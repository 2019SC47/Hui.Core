/**
 * 收货地址行政区划级联状态机。
 *
 * 这里只放纯逻辑，不碰 uni.request 也不依赖 Vue：数据源通过 fetcher 注入，
 * 页面用 reactive(new RegionCascade(fetcher)) 包装后即可直接驱动界面。
 * 抽出来的原因是级联最容易出错的两点——切换上级要清空下级、并发在途响应不能回填旧父级——
 * 需要能被 Node 断言覆盖，而不是只能在真机点出来。
 */

export interface RegionDto {
  id: string;
  countryId: string;
  parentId: string | null;
  code: string;
  name: string;
  /** 1 省 / 2 市 / 3 区县，与服务端 MallRegionDto.Level 对齐。 */
  level: number;
}

export interface CountryDto {
  id: string;
  code: string;
  name: string;
  phoneCode: string | null;
  sort: number;
  enabled: boolean;
}

export interface CascadeOption {
  id: string;
  name: string;
}

/** 级联的查询入参：省按国家取顶级（不传 parentId），市 / 区县按父级取。 */
export interface RegionQuery {
  countryId?: string;
  parentId?: string;
}

export type RegionFetcher = (query: RegionQuery) => Promise<RegionDto[]>;

/** 每一层的加载状态；loaded 表示已成功拉过一次，用于区分「还没选上级」和「拉完确实为空」。 */
export interface CascadeLayer {
  options: CascadeOption[];
  loading: boolean;
  /** 逐字展示给用户的错误原文；null 表示无错误。 */
  error: string | null;
  loaded: boolean;
}

/** 国家字典的加载三态，供界面决定显示级联、错误重试还是空态，不伪装成功。 */
export type CountryLoadStatus = 'loading' | 'ready' | 'empty' | 'error';

export type RegionLevel = 'province' | 'city' | 'district';

/** 已选中的某一层结果：id 决定提交，name 决定回显（列表未命中时仍能显示已保存名称）。 */
interface Picked {
  id: string | null;
  name: string;
}

function emptyLayer(): CascadeLayer {
  return { options: [], loading: false, error: null, loaded: false };
}

/**
 * 判定国家字典拉取结果。error 优先于空列表：接口失败和「确实没有数据」必须给不同界面，
 * 否则失败会被当成空态，用户以为系统里没有可选国家而不是网络问题。
 */
export function classifyCountryLoad(
  error: unknown,
  rows: CountryDto[] | null
): { status: CountryLoadStatus; options: CascadeOption[] } {
  if (error) {
    return { status: 'error', options: [] };
  }
  if (!rows) {
    return { status: 'loading', options: [] };
  }
  const options = rows.map((row) => ({ id: row.id, name: row.name }));

  return options.length ? { status: 'ready', options } : { status: 'empty', options: [] };
}

export class RegionCascade {
  countryId: string | null = null;

  province: Picked = { id: null, name: '' };
  city: Picked = { id: null, name: '' };
  district: Picked = { id: null, name: '' };

  provinceLayer: CascadeLayer = emptyLayer();
  cityLayer: CascadeLayer = emptyLayer();
  districtLayer: CascadeLayer = emptyLayer();

  /** 每层一个自增代号：只有当代号仍是最新时才允许写回该层结果，用于丢弃在途响应。 */
  private generation: Record<RegionLevel, number> = { province: 0, city: 0, district: 0 };

  constructor(private readonly fetch: RegionFetcher) {}

  private layerOf(level: RegionLevel): CascadeLayer {
    if (level === 'province') {
      return this.provinceLayer;
    }

    return level === 'city' ? this.cityLayer : this.districtLayer;
  }

  private pickedOf(level: RegionLevel): Picked {
    if (level === 'province') {
      return this.province;
    }

    return level === 'city' ? this.city : this.district;
  }

  /** 拉取某一层，成功后按最新代号回填；切换上级会让旧请求的代号过期，其结果被丢弃。 */
  private async load(level: RegionLevel, query: RegionQuery): Promise<void> {
    const generation = ++this.generation[level];
    const layer = this.layerOf(level);
    layer.loading = true;
    layer.error = null;
    layer.loaded = false;
    layer.options = [];

    try {
      const rows = await this.fetch(query);
      if (generation !== this.generation[level]) {
        return;
      }
      layer.options = rows.map((row) => ({ id: row.id, name: row.name }));
      layer.loaded = true;
    } catch (error) {
      if (generation !== this.generation[level]) {
        return;
      }
      layer.error = error instanceof Error && error.message ? error.message : '加载失败';
    } finally {
      if (generation === this.generation[level]) {
        layer.loading = false;
      }
    }
  }

  /** 只清选中态，不动已加载列表：用于切换上级时先归零，再按需重新拉下级。 */
  private clearPick(level: RegionLevel): void {
    this.pickedOf(level).id = null;
    this.pickedOf(level).name = '';
  }

  /** 强制让某层当前在途请求过期，并把该层列表与错误清空。 */
  private resetLayer(level: RegionLevel): void {
    this.generation[level] += 1;
    this.layerOf(level).loading = false;
    this.layerOf(level).error = null;
    this.layerOf(level).loaded = false;
    this.layerOf(level).options = [];
  }

  /**
   * 选择国家：清空省 / 市 / 区县三级选中与列表，有国家才拉省级列表（不传 parentId → 顶级）。
   * 返回该次加载 Promise，便于 hydrate 串行等待。
   */
  setCountry(countryId: string | null): Promise<void> {
    this.countryId = countryId;
    this.clearPick('province');
    this.clearPick('city');
    this.clearPick('district');
    this.resetLayer('province');
    this.resetLayer('city');
    this.resetLayer('district');

    return countryId ? this.load('province', { countryId }) : Promise.resolve();
  }

  /** 选择省：清空市 / 区县选中与列表，有省才按 parentId 拉市。 */
  setProvince(provinceId: string | null, provinceName = ''): Promise<void> {
    this.province.id = provinceId;
    this.province.name = provinceId ? provinceName : '';
    this.clearPick('city');
    this.clearPick('district');
    this.resetLayer('city');
    this.resetLayer('district');

    return provinceId ? this.load('city', { parentId: provinceId }) : Promise.resolve();
  }

  /** 选择市：新区县清空，有市才按 parentId 拉区县。 */
  setCity(cityId: string | null, cityName = ''): Promise<void> {
    this.city.id = cityId;
    this.city.name = cityId ? cityName : '';
    this.clearPick('district');
    this.resetLayer('district');

    return cityId ? this.load('district', { parentId: cityId }) : Promise.resolve();
  }

  /** 选择区县：叶子节点，只记选中，不再触发下层加载。 */
  setDistrict(districtId: string | null, districtName = ''): void {
    this.district.id = districtId;
    this.district.name = districtId ? districtName : '';
  }

  /** 从该层列表里按 id 取名称；未命中返回 null，交给调用方决定回退到已保存文本。 */
  private findName(level: RegionLevel, id: string): string | null {
    return this.layerOf(level).options.find((option) => option.id === id)?.name ?? null;
  }

  /**
   * 编辑回填：按 countryId → provinceId → cityId → districtId 逐层懒加载并选中。
   * 列表未命中该 id（例如区划被停用）时，保留传入的已保存名称而不是退化成空，
   * 否则用户会看到地址「省市区凭空消失」。
   */
  async hydrate(input: {
    countryId: string | null;
    provinceId: string | null;
    provinceName: string;
    cityId: string | null;
    cityName: string;
    districtId: string | null;
    districtName: string;
  }): Promise<void> {
    await this.setCountry(input.countryId);

    if (input.provinceId) {
      const provinceName = this.findName('province', input.provinceId) ?? input.provinceName;
      await this.setProvince(input.provinceId, provinceName);
    } else {
      await this.setProvince(null);
    }

    if (input.cityId) {
      const cityName = this.findName('city', input.cityId) ?? input.cityName;
      await this.setCity(input.cityId, cityName);
    } else {
      await this.setCity(null);
    }

    if (input.districtId) {
      const districtName = this.findName('district', input.districtId) ?? input.districtName;
      this.setDistrict(input.districtId, districtName);
    } else {
      this.setDistrict(null);
    }
  }

  /** 组装提交给服务端的区划字段：id 决定校验，名称作为 region 缺失时的兜底文本一起送。 */
  toPayload(): {
    countryId: string | null;
    provinceRegionId: string | null;
    cityRegionId: string | null;
    districtRegionId: string | null;
    province: string;
    city: string;
    district: string;
  } {
    return {
      countryId: this.countryId,
      provinceRegionId: this.province.id,
      cityRegionId: this.city.id,
      districtRegionId: this.district.id,
      province: this.province.name,
      city: this.city.name,
      district: this.district.name,
    };
  }
}

/** 两种填写方式共用的区划字段形状，保证手动模式与级联模式送出同一组键。 */
export interface RegionPayload {
  countryId: string | null;
  provinceRegionId: string | null;
  cityRegionId: string | null;
  districtRegionId: string | null;
  province: string;
  city: string;
  district: string;
}

/**
 * 编辑回显该走哪套：任一区划 id 存在才算行政区划数据。
 * 只有文本名的历史地址必须进手动模式，否则级联会把它显示成「未选国家」，用户以为已存的省市丢了。
 */
export function hasRegionSelection(source: {
  countryId?: string | null;
  provinceRegionId?: string | null;
  cityRegionId?: string | null;
  districtRegionId?: string | null;
} | null): boolean {
  if (!source) {
    return false;
  }

  return Boolean(source.countryId || source.provinceRegionId || source.cityRegionId || source.districtRegionId);
}

/**
 * 手动填写的区划载荷：四个 id 全空，服务端 ResolveAddressAsync 于是按文本原样存省、市名，不做字典校验。
 * 这里不假装校验过字典，district 的空串由调用方按服务端可选语义处理（与 toPayload 口径一致）。
 */
export function manualRegionPayload(input: { province: string; city: string; district: string }): RegionPayload {
  return {
    countryId: null,
    provinceRegionId: null,
    cityRegionId: null,
    districtRegionId: null,
    province: input.province.trim(),
    city: input.city.trim(),
    district: input.district.trim(),
  };
}
