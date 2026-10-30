using Hui.Core.Paging;

namespace Hui.Core.EAM.Admin;

public interface IEamAdminService
{
    Task<PageResult<EamEquipmentDto>> GetEquipmentsAsync(Guid orgId, EamEquipmentQuery input);
    Task<EamCommandResult> SaveEquipmentAsync(Guid orgId, Guid userId, SaveEquipmentInput input);
    Task<PageResult<EamInspectionDto>> GetInspectionsAsync(Guid orgId, EamInspectionQuery input);
    Task<EamInspectionDto?> GetInspectionAsync(Guid orgId, Guid id);
    Task<EamInspectionDto> SaveInspectionAsync(Guid orgId, Guid userId, SaveInspectionInput input);
    Task<PageResult<EamRepairDto>> GetRepairsAsync(Guid orgId, EamRepairQuery input);
    Task<EamRepairDto?> GetRepairAsync(Guid orgId, Guid id);
    Task<EamRepairDto> SaveRepairAsync(Guid orgId, Guid userId, SaveRepairInput input);
}
