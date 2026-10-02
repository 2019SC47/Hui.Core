/**
 * 收货地址行政区划级联的纯逻辑状态机：不依赖 Vue，可在 Node 直接断言。
 * 对齐 Core MallService.GetRegionsAsync（只回 Enabled、不传 parentId 即省级、Sort→Name）
 * 与 ResolveAddressAsync（省/市必填、区县可选、名称以 region 为准）。
 *
 * 每层带 {options, loading, error, loaded} 四态，与 UniApp 端 region-cascade 同口径：
 * 接口失败必须显示成失败，不能伪装成「这个省没有市」的空列表。
 */

/** 与 MallRegionDto 对齐的级联节点；level 1 省 2 市 3 区 */
export interface RegionOption {
  id: string;
  parentId: string | null;
  level: number;
  name: string;
}

/** 与 MallCountryDto 对齐的国家选项 */
export interface CountryOption {
  id: string;
  name: string;
}

/** 按国家 / 父级拉取下级的查询条件；parentId 为 null 时服务端返回省级 */
export interface RegionQuery {
  countryId: string | null;
  parentId: string | null;
}

export type RegionFetcher = (query: RegionQuery) => Promise<RegionOption[]>;

/** 级联层级：省 / 市 / 区县，与 Country 之外的三级下拉一一对应 */
export type RegionLevel = 'province' | 'city' | 'district';

/** 每一层的加载状态；loaded 表示已成功拉过一次，用于区分「还没拉过」和「拉完确实为空」 */
export interface RegionLayer {
  options: RegionOption[];
  loading: boolean;
  /** 逐字展示给用户的错误原文；null 表示无错误 */
  error: string | null;
  loaded: boolean;
}

/**
 * 某一层的界面状态：
 * needParent 未选上级、loading 加载中、error 加载失败、empty 拉完确实没有下级数据、ready 有可选项。
 */
export type RegionLevelStatus = 'needParent' | 'loading' | 'error' | 'empty' | 'ready';

export interface RegionSelection {
  countryId: string | null;
  provinceId: string | null;
  cityId: string | null;
  districtId: string | null;
}

/** 提交给服务端的行政区划字段；文本名与 id 一并送出，避免两边口径分叉 */
export interface RegionSaveFields {
  countryId: string | null;
  provinceRegionId: string | null;
  cityRegionId: string | null;
  districtRegionId: string | null;
  province: string;
  city: string;
  district: string | null;
}

function emptyLayer(): RegionLayer {
  return { options: [], loading: false, error: null, loaded: false };
}

/** 只取 Error 原文，不认识 axios 等业务错误形状：数据源在组件侧注入时已归一化成 Error */
function toErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return typeof error === 'string' && error ? error : '加载失败';
}

function findName(list: RegionOption[], id: string | null): string {
  if (!id) {
    return '';
  }
  return list.find((item) => item.id === id)?.name ?? '';
}

/**
 * 级联状态机。每层一个自增代数：改变该层的上级时只让这一层的在途响应过期，
 * 不能因为用户在别的层做了一次选择就把无关层的请求一起丢掉。
 */
export class RegionCascade {
  countries: CountryOption[] = [];
  countriesLoaded = false;
  countriesError = false;

  provinceLayer: RegionLayer = emptyLayer();
  cityLayer: RegionLayer = emptyLayer();
  districtLayer: RegionLayer = emptyLayer();

  selection: RegionSelection = { countryId: null, provinceId: null, cityId: null, districtId: null };

  /** 展示名独立保存：回填已存在地址时，即使 region 不在已载入列表里也不把名称清成空 */
  names: { province: string; city: string; district: string } = { province: '', city: '', district: '' };

  private countriesGen = 0;

  private generation: Record<RegionLevel, number> = { province: 0, city: 0, district: 0 };

  /** 每层最近一次发起加载用的查询；重试按它重拉，用户不用再选一次上级 */
  private layerQuery: Record<RegionLevel, RegionQuery | null> = { province: null, city: null, district: null };

  constructor(private readonly fetchRegions: RegionFetcher) {}

  private layerOf(level: RegionLevel): RegionLayer {
    if (level === 'province') {
      return this.provinceLayer;
    }
    return level === 'city' ? this.cityLayer : this.districtLayer;
  }

  /** 该层当前的上级 id：省级看国家，市级看省，区县级看市 */
  private parentIdOf(level: RegionLevel): string | null {
    if (level === 'province') {
      return this.selection.countryId;
    }
    return level === 'city' ? this.selection.provinceId : this.selection.cityId;
  }

  /** 按当前选择推导该层的查询；选择变化后无需外部再传 */
  private queryOf(level: RegionLevel): RegionQuery | null {
    const parentId = this.parentIdOf(level);
    if (!parentId) {
      return null;
    }
    return level === 'province'
      ? { countryId: parentId, parentId: null }
      : { countryId: this.selection.countryId, parentId };
  }

  /** 拉取一层：只有代数仍是最新时才写回，失败记错误原文、不把失败写成空列表 */
  private async load(level: RegionLevel, query: RegionQuery): Promise<void> {
    const token = ++this.generation[level];
    const layer = this.layerOf(level);
    this.layerQuery[level] = query;
    layer.loading = true;
    layer.error = null;
    layer.loaded = false;
    layer.options = [];

    try {
      const list = await this.fetchRegions(query);
      if (token !== this.generation[level]) {
        return;
      }
      layer.options = list;
      layer.loaded = true;
    } catch (error) {
      if (token !== this.generation[level]) {
        return;
      }
      layer.error = toErrorMessage(error);
    } finally {
      if (token === this.generation[level]) {
        layer.loading = false;
      }
    }
  }

  /** 让该层在途请求过期并清空列表与错误：上级变了就用不上旧父级的结果 */
  private resetLayer(level: RegionLevel): void {
    this.generation[level] += 1;
    this.layerQuery[level] = null;
    const layer = this.layerOf(level);
    layer.loading = false;
    layer.error = null;
    layer.loaded = false;
    layer.options = [];
  }

  /** 载入国家字典：失败置错误态、不伪装成功；成功且非空才允许走级联模式 */
  async loadCountries(fetchCountries: () => Promise<CountryOption[]>): Promise<boolean> {
    const token = ++this.countriesGen;
    this.countriesLoaded = false;
    this.countriesError = false;
    this.countries = [];
    try {
      const list = await fetchCountries();
      if (token !== this.countriesGen) {
        return false;
      }
      this.countries = list;
      this.countriesLoaded = true;
      return true;
    } catch {
      if (token !== this.countriesGen) {
        return false;
      }
      this.countriesError = true;
      return false;
    }
  }

  /** 选国家：清空省市区选择与下级列表，并载入省级（parentId=null） */
  async selectCountry(countryId: string | null): Promise<void> {
    this.selection = { countryId, provinceId: null, cityId: null, districtId: null };
    this.names = { province: '', city: '', district: '' };
    this.resetLayer('province');
    this.resetLayer('city');
    this.resetLayer('district');
    const query = this.queryOf('province');
    if (!query) {
      return;
    }
    await this.load('province', query);
  }

  /** 选省/州：清空市、区，载入市级 */
  async selectProvince(provinceId: string | null): Promise<void> {
    this.selection.provinceId = provinceId;
    this.selection.cityId = null;
    this.selection.districtId = null;
    this.resetLayer('city');
    this.resetLayer('district');
    this.names.city = '';
    this.names.district = '';
    this.names.province = findName(this.provinceLayer.options, provinceId);
    const query = this.queryOf('city');
    if (!query) {
      return;
    }
    await this.load('city', query);
  }

  /** 选市：清空区，载入区级 */
  async selectCity(cityId: string | null): Promise<void> {
    this.selection.cityId = cityId;
    this.selection.districtId = null;
    this.resetLayer('district');
    this.names.district = '';
    this.names.city = findName(this.cityLayer.options, cityId);
    const query = this.queryOf('district');
    if (!query) {
      return;
    }
    await this.load('district', query);
  }

  /** 选区/县：末级无下级，可留空表示清空；不影响其他层的在途请求 */
  selectDistrict(districtId: string | null): void {
    this.selection.districtId = districtId;
    this.names.district = findName(this.districtLayer.options, districtId);
  }

  /**
   * 重试某一层：按该层最近一次查询重拉，父级没选时不发请求。
   * 一次点击只发一个请求，不做自动重试循环。
   */
  async retryLayer(level: RegionLevel): Promise<void> {
    const query = this.layerQuery[level] ?? this.queryOf(level);
    if (!query) {
      return;
    }
    await this.load(level, query);
  }

  /** 界面按此决定显示「未选择上级 / 加载中 / 加载失败 / 确实没有下级 / 可选」，失败不能塌成空态 */
  layerStatus(level: RegionLevel): RegionLevelStatus {
    const layer = this.layerOf(level);
    if (!this.parentIdOf(level)) {
      return 'needParent';
    }
    if (layer.loading) {
      return 'loading';
    }
    if (layer.error) {
      return 'error';
    }
    if (layer.loaded && layer.options.length === 0) {
      return 'empty';
    }
    return 'ready';
  }

  /**
   * 回填已有地址：按 RegionId 直接设定选择与展示名，再并行载入三级列表。
   * 名称取地址里存的文本，不被后续列表载入覆盖，因此 region 不在列表（如已停用）时仍显示原名称。
   * 三层各自维护错误态，某一层失败只显示那一层失败，其余层照常可用。
   */
  async backfill(input: {
    countryId: string | null;
    provinceId: string | null;
    cityId: string | null;
    districtId: string | null;
    province: string;
    city: string;
    district: string;
  }): Promise<void> {
    this.selection = {
      countryId: input.countryId,
      provinceId: input.provinceId,
      cityId: input.cityId,
      districtId: input.districtId,
    };
    this.names = { province: input.province, city: input.city, district: input.district };
    this.resetLayer('province');
    this.resetLayer('city');
    this.resetLayer('district');

    const tasks: Promise<void>[] = [];
    if (input.countryId) {
      tasks.push(this.load('province', { countryId: input.countryId, parentId: null }));
    }
    if (input.provinceId) {
      tasks.push(this.load('city', { countryId: input.countryId, parentId: input.provinceId }));
    }
    if (input.cityId) {
      tasks.push(this.load('district', { countryId: input.countryId, parentId: input.cityId }));
    }
    await Promise.all(tasks);
  }

  /** 级联模式是否具备提交条件：国家字典可用且省、市已选（区县可选，与服务端一致） */
  canSubmitRegion(): boolean {
    return (
      this.countriesLoaded &&
      this.countries.length > 0 &&
      this.selection.countryId != null &&
      this.selection.provinceId != null &&
      this.selection.cityId != null
    );
  }

  toSaveFields(): RegionSaveFields {
    return {
      countryId: this.selection.countryId,
      provinceRegionId: this.selection.provinceId,
      cityRegionId: this.selection.cityId,
      districtRegionId: this.selection.districtId,
      province: this.names.province,
      city: this.names.city,
      district: this.names.district || null,
    };
  }
}
