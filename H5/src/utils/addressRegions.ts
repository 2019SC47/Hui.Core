/**
 * 收货地址行政区划级联的纯逻辑状态机：不依赖 Vue，可在 Node 直接断言。
 * 对齐 Core MallService.GetRegionsAsync（只回 Enabled、不传 parentId 即省级、Sort→Name）
 * 与 ResolveAddressAsync（省/市必填、区县可选、名称以 region 为准）。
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

/** 按国家 / 父级拉取下级列表；parentId 为 null 时服务端返回省级 */
export type RegionFetcher = (params: {
  countryId: string | null;
  parentId: string | null;
}) => Promise<RegionOption[]>;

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

function findName(list: RegionOption[], id: string | null): string {
  if (!id) {
    return '';
  }
  return list.find((item) => item.id === id)?.name ?? '';
}

/**
 * 级联状态机。gen 为代数令牌：每次改变上级选择或重新载入都会自增，
 * 在途的下级响应回来时若代数已变（用户又切了上级），直接丢弃，绝不写进新父级的列表。
 */
export class RegionCascade {
  countries: CountryOption[] = [];
  countriesLoaded = false;
  countriesError = false;

  provinces: RegionOption[] = [];
  cities: RegionOption[] = [];
  districts: RegionOption[] = [];

  selection: RegionSelection = { countryId: null, provinceId: null, cityId: null, districtId: null };

  /** 展示名独立保存：回填已存在地址时，即使 region 不在已载入列表里也不把名称清成空 */
  names: { province: string; city: string; district: string } = { province: '', city: '', district: '' };

  private gen = 0;

  constructor(private readonly fetchRegions: RegionFetcher) {}

  private bump(): number {
    return ++this.gen;
  }

  /** 载入国家字典：失败置错误态、不伪装成功；成功且非空才允许走级联模式 */
  async loadCountries(fetchCountries: () => Promise<CountryOption[]>): Promise<boolean> {
    const token = this.bump();
    this.countriesLoaded = false;
    this.countriesError = false;
    this.countries = [];
    try {
      const list = await fetchCountries();
      if (token !== this.gen) {
        return false;
      }
      this.countries = list;
      this.countriesLoaded = true;
      return true;
    } catch {
      if (token !== this.gen) {
        return false;
      }
      this.countriesError = true;
      return false;
    }
  }

  /** 选国家：清空省市区选择与下级列表，并载入省级（parentId=null） */
  async selectCountry(countryId: string | null): Promise<void> {
    const token = this.bump();
    this.selection = { countryId, provinceId: null, cityId: null, districtId: null };
    this.names = { province: '', city: '', district: '' };
    this.cities = [];
    this.districts = [];
    this.provinces = [];
    if (!countryId) {
      return;
    }
    const list = await this.fetchRegions({ countryId, parentId: null });
    if (token !== this.gen) {
      return;
    }
    this.provinces = list;
  }

  /** 选省/州：清空市、区，载入市级 */
  async selectProvince(provinceId: string | null): Promise<void> {
    const token = this.bump();
    this.selection.provinceId = provinceId;
    this.selection.cityId = null;
    this.selection.districtId = null;
    this.cities = [];
    this.districts = [];
    this.names.city = '';
    this.names.district = '';
    this.names.province = findName(this.provinces, provinceId);
    if (!provinceId) {
      return;
    }
    const list = await this.fetchRegions({ countryId: this.selection.countryId, parentId: provinceId });
    if (token !== this.gen) {
      return;
    }
    this.cities = list;
  }

  /** 选市：清空区，载入区级 */
  async selectCity(cityId: string | null): Promise<void> {
    const token = this.bump();
    this.selection.cityId = cityId;
    this.selection.districtId = null;
    this.districts = [];
    this.names.district = '';
    this.names.city = findName(this.cities, cityId);
    if (!cityId) {
      return;
    }
    const list = await this.fetchRegions({ countryId: this.selection.countryId, parentId: cityId });
    if (token !== this.gen) {
      return;
    }
    this.districts = list;
  }

  /** 选区/县：末级，无下级，可留空表示清空 */
  selectDistrict(districtId: string | null): void {
    this.bump();
    this.selection.districtId = districtId;
    this.names.district = findName(this.districts, districtId);
  }

  /**
     * 回填已有地址：按 RegionId 直接设定选择与展示名，再并行载入三级列表。
     * 名称取地址里存的文本，不被后续列表载入覆盖，因此 region 不在列表（如已停用）时仍显示原名称。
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
    const token = this.bump();
    this.selection = {
      countryId: input.countryId,
      provinceId: input.provinceId,
      cityId: input.cityId,
      districtId: input.districtId,
    };
    this.names = { province: input.province, city: input.city, district: input.district };
    this.provinces = [];
    this.cities = [];
    this.districts = [];

    const tasks: Promise<void>[] = [];
    if (input.countryId) {
      tasks.push(
        this.fetchRegions({ countryId: input.countryId, parentId: null }).then((list) => {
          if (token === this.gen) this.provinces = list;
        }),
      );
    }
    if (input.provinceId) {
      tasks.push(
        this.fetchRegions({ countryId: input.countryId, parentId: input.provinceId }).then((list) => {
          if (token === this.gen) this.cities = list;
        }),
      );
    }
    if (input.cityId) {
      tasks.push(
        this.fetchRegions({ countryId: input.countryId, parentId: input.cityId }).then((list) => {
          if (token === this.gen) this.districts = list;
        }),
      );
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
