using UnityEditor;
using UnityEngine;

namespace ProjectEve.EditorTools
{
    public static class AttackAnimationAudit
    {
        public static void Run()
        {
            const string path = "Assets/ThirdParty/Quaternius/Characters/Warrior.fbx";
            var model = Object.Instantiate(AssetDatabase.LoadAssetAtPath<GameObject>(path));
            foreach (var asset in AssetDatabase.LoadAllAssetsAtPath(path))
            {
                if (!(asset is AnimationClip clip) || clip.name.StartsWith("__preview__") || !clip.name.Contains("Sword_Attack")) continue;
                Debug.Log("ATTACK_AUDIT_CLIP " + clip.name + " loop=" + clip.isLooping + " length=" + clip.length);
                foreach (var binding in AnimationUtility.GetCurveBindings(clip))
                    if (binding.propertyName.Contains("Position") && (binding.path == "" || binding.path.EndsWith("Hips") || binding.path.EndsWith("CharacterArmature")))
                    {
                        var curve = AnimationUtility.GetEditorCurve(clip, binding);
                        Debug.Log("ATTACK_AUDIT_ROOT " + binding.path + " " + binding.propertyName + " start=" + curve.Evaluate(0) + " middle=" + curve.Evaluate(clip.length * .5f) + " end=" + curve.Evaluate(clip.length));
                    }
                for (var sample = 0; sample <= 8; sample++)
                {
                    clip.SampleAnimation(model, clip.length * sample / 8f);
                    foreach (var bone in model.GetComponentsInChildren<Transform>())
                        if (bone.name == "Hips" || bone.name == "Warrior_Sword") Debug.Log("ATTACK_AUDIT_POSE " + clip.name + " t=" + sample + " " + bone.name + " pos=" + bone.position + " rot=" + bone.eulerAngles);
                }
            }
            Object.DestroyImmediate(model);
        }
    }
}
