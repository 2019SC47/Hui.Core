using System.Windows;
using System.Windows.Controls;

namespace Hui.Wpf;

public partial class MallAddressEditWindow : Window
{
    private readonly MallApiClient _mall;
    private readonly MallAddressDto? _existing;
    private bool _loading;
    private bool _submitting;
    private bool _suppressCascade;

    public MallAddressEditWindow(MallApiClient mall, MallAddressDto? existing)
    {
        _mall = mall;
        _existing = existing;
        InitializeComponent();
        Title = existing is null ? "新增收货地址" : "编辑收货地址";
        Loaded += async (_, _) => await InitializeAsync();
    }

    private async Task InitializeAsync()
    {
        if (_loading) return;
        _loading = true;
        try
        {
            _suppressCascade = true;
            ReceiverBox.Text = _existing?.ReceiverName ?? string.Empty;
            PhoneBox.Text = _existing?.Phone ?? string.Empty;
            DetailBox.Text = _existing?.Detail ?? string.Empty;
            PostalBox.Text = _existing?.PostalCode ?? string.Empty;
            DefaultCheck.IsChecked = _existing?.IsDefault ?? false;

            var countries = await _mall.GetCountriesAsync();
            CountrySelector.ItemsSource = countries;
            if (_existing?.CountryId is Guid countryId)
            {
                CountrySelector.SelectedItem = countries.FirstOrDefault(item => item.Id == countryId);
            }
            else if (countries.Count > 0)
            {
                CountrySelector.SelectedIndex = 0;
            }

            if (_existing != null) await RestoreCascadeAsync();
            _suppressCascade = false;
        }
        catch (Exception ex)
        {
            StatusText.Text = ex.Message;
        }
        finally
        {
            _loading = false;
            _suppressCascade = false;
        }
    }

    /// <summary>编辑回填：按已有 regionId 逐级恢复省/市/区选择</summary>
    private async Task RestoreCascadeAsync()
    {
        if (CountrySelector.SelectedItem is MallCountryDto)
        {
            await LoadProvincesAsync();
            if (_existing!.ProvinceRegionId is Guid provinceId)
            {
                ProvinceSelector.SelectedItem = ProvinceSelector.ItemsSource is List<MallRegionDto> provinces
                    ? provinces.FirstOrDefault(item => item.Id == provinceId) : null;
            }
        }
        if (ProvinceSelector.SelectedItem is MallRegionDto)
        {
            await LoadCitiesAsync();
            if (_existing!.CityRegionId is Guid cityId)
            {
                CitySelector.SelectedItem = CitySelector.ItemsSource is List<MallRegionDto> cities
                    ? cities.FirstOrDefault(item => item.Id == cityId) : null;
            }
        }
        if (CitySelector.SelectedItem is MallRegionDto && _existing!.DistrictRegionId is Guid districtId)
        {
            await LoadDistrictsAsync();
            DistrictSelector.SelectedItem = DistrictSelector.ItemsSource is List<MallRegionDto> districts
                ? districts.FirstOrDefault(item => item.Id == districtId) : null;
        }
    }

    private async Task LoadProvincesAsync()
    {
        var countryId = CountrySelector.SelectedItem is MallCountryDto country ? country.Id : (Guid?)null;
        ProvinceSelector.ItemsSource = countryId.HasValue ? await _mall.GetRegionsAsync(countryId, null) : null;
        ProvinceSelector.SelectedIndex = -1;
    }

    private async Task LoadCitiesAsync()
    {
        var provinceId = ProvinceSelector.SelectedItem is MallRegionDto province ? province.Id : (Guid?)null;
        CitySelector.ItemsSource = provinceId.HasValue ? await _mall.GetRegionsAsync(null, provinceId) : null;
        CitySelector.SelectedIndex = -1;
    }

    private async Task LoadDistrictsAsync()
    {
        var cityId = CitySelector.SelectedItem is MallRegionDto city ? city.Id : (Guid?)null;
        DistrictSelector.ItemsSource = cityId.HasValue ? await _mall.GetRegionsAsync(null, cityId) : null;
        DistrictSelector.SelectedIndex = -1;
    }

    private async void CountrySelector_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (_loading || _suppressCascade) return;
        try
        {
            await LoadProvincesAsync();
        }
        catch (Exception ex)
        {
            StatusText.Text = ex.Message;
        }
    }

    private async void ProvinceSelector_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (_loading || _suppressCascade) return;
        try
        {
            await LoadCitiesAsync();
        }
        catch (Exception ex)
        {
            StatusText.Text = ex.Message;
        }
    }

    private async void CitySelector_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (_loading || _suppressCascade) return;
        try
        {
            await LoadDistrictsAsync();
        }
        catch (Exception ex)
        {
            StatusText.Text = ex.Message;
        }
    }

    private async void Submit_Click(object sender, RoutedEventArgs e)
    {
        if (_submitting) return;
        var receiver = ReceiverBox.Text.Trim();
        var phone = PhoneBox.Text.Trim();
        var detail = DetailBox.Text.Trim();
        if (receiver.Length == 0)
        {
            StatusText.Text = "请填写收货人";
            return;
        }
        if (phone.Length == 0)
        {
            StatusText.Text = "请填写联系电话";
            return;
        }
        if (ProvinceSelector.SelectedItem is not MallRegionDto province || CitySelector.SelectedItem is not MallRegionDto city)
        {
            StatusText.Text = "请选择省/州与城市";
            return;
        }
        _submitting = true;
        SubmitButton.IsEnabled = false;
        try
        {
            await _mall.SaveAddressAsync(new SaveMallAddressInput
            {
                Id = _existing?.Id,
                ReceiverName = receiver,
                Phone = phone,
                CountryId = CountrySelector.SelectedItem is MallCountryDto country ? country.Id : null,
                ProvinceRegionId = province.Id,
                CityRegionId = city.Id,
                DistrictRegionId = DistrictSelector.SelectedItem is MallRegionDto district ? district.Id : null,
                Detail = detail,
                PostalCode = string.IsNullOrWhiteSpace(PostalBox.Text) ? null : PostalBox.Text.Trim(),
                IsDefault = DefaultCheck.IsChecked == true
            });
            DialogResult = true;
        }
        catch (Exception ex)
        {
            StatusText.Text = ex.Message;
            SubmitButton.IsEnabled = true;
        }
        finally
        {
            _submitting = false;
        }
    }

    private void Cancel_Click(object sender, RoutedEventArgs e) => DialogResult = false;
}
