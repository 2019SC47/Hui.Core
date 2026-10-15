using System.Security.Cryptography;
using System.Text;
using Hui.Core.ERP.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.Partner.Entities;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.Application.Services;

namespace Hui.Core.Partner.Admin;

public class PartnerAdminService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork) : ApplicationService, IPartnerAdminService
{
    public async Task<PageResult<PartnerCompanyAdminListDto>> GetListAsync(PartnerCompanyAdminQueryInput input)
    {
        RefAsync<int> total = 0;
        var query = db.Queryable<PartnerCompany>()
            .WhereIF(!string.IsNullOrWhiteSpace(input.Status), x => x.Status == input.Status!.Trim().ToLowerInvariant())
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x =>
                x.Name.Contains(input.Keyword!.Trim()) ||
                (x.UnifiedCreditCode != null && x.UnifiedCreditCode.Contains(input.Keyword!.Trim())));

        var items = await query.OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .ToPageListAsync(input.PageIndex, input.PageSize, total);

        if (items.Count == 0)
            return new([], total.Value, input.PageIndex, input.PageSize);

        var companyIds = items.Select(x => x.Id).ToList();

        var bindings = await db.Queryable<PartnerCompanyBinding>()
            .Where(x => companyIds.Contains(x.CompanyId) && x.Status == "active")
            .GroupBy(x => x.CompanyId)
            .Select(x => new { CompanyId = x.CompanyId, Count = SqlFunc.AggregateCount(x.Id) })
            .ToListAsync();
        var bindingCountDict = bindings.ToDictionary(x => x.CompanyId, x => x.Count);

        var members = await db.Queryable<PartnerCompanyMember>()
            .Where(x => companyIds.Contains(x.CompanyId) && x.Status == PartnerMemberStatuses.Active)
            .GroupBy(x => x.CompanyId)
            .Select(x => new { CompanyId = x.CompanyId, Count = SqlFunc.AggregateCount(x.Id) })
            .ToListAsync();
        var memberCountDict = members.ToDictionary(x => x.CompanyId, x => x.Count);

        var dtos = items.Select(x => new PartnerCompanyAdminListDto
        {
            Id = x.Id,
            Name = x.Name,
            UnifiedCreditCode = x.UnifiedCreditCode,
            ContactName = x.ContactName,
            Phone = x.Phone,
            Email = x.Email,
            Status = x.Status,
            BindingCount = bindingCountDict.GetValueOrDefault(x.Id, 0),
            MemberCount = memberCountDict.GetValueOrDefault(x.Id, 0),
            CreatedAt = x.CreatedAt
        }).ToList();

        return new(dtos, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PartnerCompanyAdminDetailDto> GetDetailAsync(Guid id)
    {
        var company = await db.Queryable<PartnerCompany>().InSingleAsync(id)
            ?? throw new UserFriendlyException("企业不存在。");

        var bindings = await db.Queryable<PartnerCompanyBinding>()
            .Where(x => x.CompanyId == id)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .ToListAsync();

        var orgIds = bindings.Select(b => b.OrgId).Distinct().ToList();
        var orgs = orgIds.Count > 0
            ? await db.Queryable<SOrg>().Where(o => orgIds.Contains(o.Id)).ToListAsync()
            : [];
        var orgDict = orgs.ToDictionary(x => x.Id, x => x.Name);

        var supplierIds = bindings.Where(b => b.BindingType == PartnerBindingTypes.Supplier).Select(b => b.BusinessId).Distinct().ToList();
        var suppliers = supplierIds.Count > 0
            ? await db.Queryable<ErpSupplier>().Where(s => supplierIds.Contains(s.Id)).ToListAsync()
            : [];
        var supplierDict = suppliers.ToDictionary(x => x.Id, x => x.Name);

        var bindingDtos = bindings.Select(b => new PartnerBindingAdminDto
        {
            Id = b.Id,
            OrgId = b.OrgId,
            OrgName = orgDict.GetValueOrDefault(b.OrgId, string.Empty),
            BindingType = b.BindingType,
            BusinessId = b.BusinessId,
            BusinessName = b.BindingType == PartnerBindingTypes.Supplier ? supplierDict.GetValueOrDefault(b.BusinessId, string.Empty) : string.Empty,
            Status = b.Status,
            CreatedAt = b.CreatedAt
        }).ToList();

        var members = await db.Queryable<PartnerCompanyMember, SUser>((m, u) => new JoinQueryInfos(
                JoinType.Inner, m.UserId == u.Id))
            .Where((m, u) => m.CompanyId == id)
            .OrderBy((m, u) => m.CreatedAt, OrderByType.Asc)
            .Select((m, u) => new
            {
                Member = m,
                u.Account
            })
            .ToListAsync();

        var memberIds = members.Select(x => x.Member.Id).ToList();
        var roles = memberIds.Count > 0
            ? await db.Queryable<PartnerMemberRole>().Where(r => memberIds.Contains(r.MemberId)).ToListAsync()
            : [];
        var roleDict = roles.GroupBy(r => r.MemberId).ToDictionary(g => g.Key, g => g.Select(x => x.RoleCode).ToList());

        var memberDtos = members.Select(x => new PartnerMemberAdminDto
        {
            MemberId = x.Member.Id,
            UserId = x.Member.UserId,
            Account = x.Account,
            DisplayName = x.Member.DisplayName,
            IsOwner = x.Member.IsOwner,
            Status = x.Member.Status,
            Roles = roleDict.GetValueOrDefault(x.Member.Id, []),
            CreatedAt = x.Member.CreatedAt
        }).ToList();

        return new PartnerCompanyAdminDetailDto
        {
            Id = company.Id,
            Name = company.Name,
            UnifiedCreditCode = company.UnifiedCreditCode,
            ContactName = company.ContactName,
            Phone = company.Phone,
            Email = company.Email,
            Address = company.Address,
            Status = company.Status,
            BindingCount = bindingDtos.Count,
            MemberCount = memberDtos.Count,
            CreatedAt = company.CreatedAt,
            Bindings = bindingDtos,
            Members = memberDtos
        };
    }

    public async Task<AdminOpenCollaborationResultDto> OpenSupplierCollaborationAsync(Guid adminUserId, AdminOpenSupplierCollaborationInput input)
    {
        var supplier = await db.Queryable<ErpSupplier>().InSingleAsync(input.SupplierId)
            ?? throw new UserFriendlyException("指定的 ERP 供应商不存在。");

        var targetOrgId = input.OrgId != Guid.Empty ? input.OrgId : supplier.OrgId;
        if (supplier.OrgId != targetOrgId)
            throw new UserFriendlyException("供应商与指定的业务组织不匹配。");

        var existingBinding = await db.Queryable<PartnerCompanyBinding>()
            .FirstAsync(b => b.OrgId == targetOrgId && b.BindingType == PartnerBindingTypes.Supplier && b.BusinessId == input.SupplierId && b.Status == "active");

        if (existingBinding != null)
            throw new UserFriendlyException("该供应商已开通外部企业协作，请勿重复开通。");

        var creditCode = !string.IsNullOrWhiteSpace(input.UnifiedCreditCode) ? input.UnifiedCreditCode.Trim() : supplier.TaxNo;

        PartnerCompany? company = null;
        if (!string.IsNullOrWhiteSpace(creditCode))
        {
            company = await db.Queryable<PartnerCompany>().FirstAsync(c => c.UnifiedCreditCode == creditCode);
        }
        if (company == null)
        {
            company = await db.Queryable<PartnerCompany>().FirstAsync(c => c.Name == input.CompanyName.Trim());
        }

        var now = DateTime.UtcNow;
        var rawToken = $"{Guid.NewGuid():N}{Guid.NewGuid():N}";
        var tokenHash = ComputeHash(rawToken);
        var expiresAt = now.AddDays(7);

        await unitOfWork.BeginAsync();
        try
        {
            if (company == null)
            {
                company = new PartnerCompany
                {
                    Id = IdGenerator.New(),
                    Name = input.CompanyName.Trim(),
                    UnifiedCreditCode = creditCode,
                    ContactName = supplier.ContactName,
                    Phone = supplier.Phone,
                    Email = supplier.Email ?? input.InviteeEmail?.Trim(),
                    Status = PartnerCompanyStatuses.Pending,
                    CreatedAt = now
                };
                await db.Insertable(company).ExecuteCommandAsync();
            }

            var binding = new PartnerCompanyBinding
            {
                Id = IdGenerator.New(),
                CompanyId = company.Id,
                OrgId = targetOrgId,
                BindingType = PartnerBindingTypes.Supplier,
                BusinessId = input.SupplierId,
                Status = "active",
                CreatedBy = adminUserId,
                CreatedAt = now
            };
            await db.Insertable(binding).ExecuteCommandAsync();

            var invitation = new PartnerInvitation
            {
                Id = IdGenerator.New(),
                CompanyId = company.Id,
                InviteeEmail = input.InviteeEmail?.Trim() ?? supplier.Email,
                InviteeMobile = input.InviteeMobile?.Trim() ?? supplier.Phone,
                TokenHash = tokenHash,
                RoleCodes = [PartnerRoles.Owner, PartnerRoles.Commercial],
                Status = PartnerInvitationStatuses.Pending,
                ExpiresAt = expiresAt,
                InvitedBy = adminUserId,
                CreatedAt = now
            };
            await db.Insertable(invitation).ExecuteCommandAsync();

            await unitOfWork.CommitAsync();

            return new AdminOpenCollaborationResultDto
            {
                CompanyId = company.Id,
                InvitationId = invitation.Id,
                InvitationToken = rawToken,
                ExpiresAt = expiresAt
            };
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task ChangeStatusAsync(Guid id, Guid adminUserId, ChangeCompanyStatusInput input)
    {
        if (!PartnerCompanyStatuses.IsValid(input.Status))
            throw new UserFriendlyException("目标企业状态无效。");

        var company = await db.Queryable<PartnerCompany>().InSingleAsync(id)
            ?? throw new UserFriendlyException("企业不存在。");

        if (company.Status == input.Status) return;

        await db.Updateable<PartnerCompany>()
            .SetColumns(c => new PartnerCompany
            {
                Status = input.Status.Trim().ToLowerInvariant(),
                UpdatedAt = DateTime.UtcNow
            })
            .Where(c => c.Id == id)
            .ExecuteCommandAsync();
    }

    private static string ComputeHash(string input)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(input));
        return Convert.ToHexString(bytes).ToLowerInvariant();
    }
}
