export type PlatformName = 'mp-weixin' | 'h5' | 'app' | 'unknown';

function detectPlatform(): PlatformName {
  const uniPlatform = String(uni.getSystemInfoSync().uniPlatform ?? '');

  if (uniPlatform === 'mp-weixin') {
    return 'mp-weixin';
  }

  if (uniPlatform === 'web') {
    return 'h5';
  }

  if (uniPlatform.startsWith('app')) {
    return 'app';
  }

  return 'unknown';
}

/** 平台差异统一从这里取值，页面代码不直接写条件编译判断来源。 */
export const PLATFORM: PlatformName = detectPlatform();

export interface PickedFile {
  /** 平台临时路径，直接交给上传接口。 */
  path: string;
  name: string;
  size: number;
}

interface ChooseFileResult {
  tempFiles?: Array<{ path?: string; name?: string; size?: number }>;
}

/** @dcloudio/types 没收录这两个选文件接口，只在本模块内声明最小调用形状。 */
type ChooseFiles = (options: unknown) => void;

interface UniWithFileChooser {
  chooseFile?: ChooseFiles;
  chooseMessageFile?: ChooseFiles;
}

function toPickedFiles(result: ChooseFileResult): PickedFile[] {
  return (result.tempFiles ?? []).map((file) => ({
    path: String(file.path ?? ''),
    name: String(file.name ?? '未命名文件'),
    size: Number(file.size ?? 0),
  }));
}

/**
 * 选本地文件：H5 与 App 走通用文件选择，微信小程序拿不到任意文件，
 * 只能从聊天记录里选（chooseMessageFile）。
 */
export function chooseFiles(count = 9): Promise<PickedFile[]> {
  const chooser: ChooseFiles =
    (uni as unknown as UniWithFileChooser)[PLATFORM === 'mp-weixin' ? 'chooseMessageFile' : 'chooseFile']!;

  return new Promise<PickedFile[]>((resolve, reject) => {
    chooser({
      count,
      type: 'all',
      success: (result: ChooseFileResult) => {
        const files = toPickedFiles(result).filter((file) => file.path);
        if (files.length > 0) {
          resolve(files);
          return;
        }

        reject(new Error('未选择文件'));
      },
      fail: (error: { errMsg?: string }) => {
        reject(new Error(error.errMsg || '选择文件失败'));
      },
    });
  });
}
