import urllib.request
import json
import os
import shutil
import base64
import sys

sys.stdout.reconfigure(encoding='utf-8')

headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    'Accept': 'application/vnd.github.v3+json'
}

BASE_DIR = r"d:\Project\PEMS\.agents\skills"
GLOBAL_DIR = r"C:\Users\29125\.gemini\config\skills"

def download_item(item, target_dir):
    os.makedirs(target_dir, exist_ok=True)
    item_type = item['type']
    item_name = item['name']
    
    if item_type == 'file':
        target_file = os.path.join(target_dir, item_name)
        # 如果已包含 content (base64)
        if 'content' in item and item.get('encoding') == 'base64':
            file_bytes = base64.b64decode(item['content'])
            with open(target_file, 'wb') as f:
                f.write(file_bytes)
            print(f"    Saved file: {item_name} ({len(file_bytes)} bytes)")
        else:
            # 请求文件 content 或 download_url
            download_url = item.get('download_url') or item.get('url')
            req = urllib.request.Request(download_url, headers={'User-Agent': 'curl/7.68.0'})
            try:
                with urllib.request.urlopen(req, timeout=15) as r:
                    content = r.read()
                with open(target_file, 'wb') as f:
                    f.write(content)
                print(f"    Downloaded: {item_name} ({len(content)} bytes)")
            except Exception as e:
                print(f"    Failed {item_name}: {e}")
                
    elif item_type == 'dir':
        sub_dir = os.path.join(target_dir, item_name)
        os.makedirs(sub_dir, exist_ok=True)
        url = item['url']
        req = urllib.request.Request(url, headers=headers)
        try:
            with urllib.request.urlopen(req, timeout=10) as r:
                sub_items = json.loads(r.read().decode('utf-8'))
            for sub_item in sub_items:
                download_item(sub_item, sub_dir)
        except Exception as e:
            print(f"    Failed dir {item_name}: {e}")

def main():
    print("=== Fetching Anthropics Skills List from GitHub ===")
    url = "https://api.github.com/repos/anthropics/skills/contents/skills"
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=10) as r:
        skills = json.loads(r.read().decode('utf-8'))
    
    print(f"Found {len(skills)} official skills in anthropics/skills.\n")
    
    for i, skill in enumerate(skills):
        skill_name = skill['name']
        print(f"[{i+1}/{len(skills)}] Processing: {skill_name} ...")
        dest_path = os.path.join(BASE_DIR, skill_name)
        os.makedirs(dest_path, exist_ok=True)
        
        # 获取目录详情
        skill_url = skill['url']
        req_skill = urllib.request.Request(skill_url, headers=headers)
        try:
            with urllib.request.urlopen(req_skill, timeout=10) as r:
                items = json.loads(r.read().decode('utf-8'))
            for item in items:
                download_item(item, dest_path)
        except Exception as e:
            print(f"  Error processing {skill_name}: {e}")
            
    print("\n=== Syncing to Global Config ===")
    os.makedirs(GLOBAL_DIR, exist_ok=True)
    for skill in skills:
        skill_name = skill['name']
        src = os.path.join(BASE_DIR, skill_name)
        dst = os.path.join(GLOBAL_DIR, skill_name)
        if os.path.exists(src):
            if os.path.exists(dst):
                shutil.rmtree(dst)
            shutil.copytree(src, dst)
            print(f"  Synced {skill_name} -> {dst}")
            
    print("\n=== All Anthropics Skills Successfully Downloaded & Synced ===")

if __name__ == '__main__':
    main()
