using Hui.Core.Paging;
using Hui.Core.Storage.Entities;
using Hui.Core.Storage.Files;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Storage.Admin;

public sealed class StorageAdminService(ISqlSugarClient db, StorageService storageService) : ITransientDependency
{
    public async Task<PageResult<FileStorageDto>> GetFilesAsync(FileStorageQuery input)
    {
        var query = db.Queryable<FileStorage>()
            .WhereIF(!string.IsNullOrWhiteSpace(input.FtpServerCode), x => x.FtpServerCode == input.FtpServerCode)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x =>
                x.OriginalName.Contains(input.Keyword!) || x.StoredName.Contains(input.Keyword!));
        RefAsync<int> total = 0;
        var rows = await query.OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<FileStorageDto>(rows.Select(StorageService.ToDto).ToList(), total.Value, input.PageIndex, input.PageSize);
    }

    public Task<Guid> RegisterAsync(RegisterPhysicalFileInput input, Guid? userId) =>
        storageService.RegisterPhysicalFileAsync(input, userId);

    public Task<List<FileRelationDto>> GetRelationsAsync(string bizType, Guid bizId, Guid? bizSubId) =>
        storageService.GetRelationsAsync(bizType, bizId, bizSubId);

    public Task<Guid> AttachAsync(AttachFileInput input, Guid? userId) => storageService.AttachAsync(input, userId);

    public Task DetachAsync(Guid id) => storageService.DetachAsync(id);

    public async Task DeleteRecordAsync(Guid id)
    {
        if (await db.Queryable<FileRelation>().AnyAsync(x => x.FileId == id))
            throw new UserFriendlyException("文件仍有关联业务，不能删除物理记录。");
        await db.Deleteable<FileStorage>().Where(x => x.Id == id).ExecuteCommandAsync();
    }
}
