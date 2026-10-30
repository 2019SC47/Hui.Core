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

namespace Hui.Core.Partner;

public class PartnerService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork) : ApplicationService, IPartnerService
{
    private static readonly string[] SupplierVisiblePurchaseOrderStatuses = ["OPEN", "PARTIALLY_RECEIVED", "RECEIVED"];

    public async Task<PageResult<PartnerPurchaseOrderListDto>> GetPurchaseOrdersAsync(
        Guid userId, Guid companyId, PartnerPurchaseOrderQueryInput input)
    {
        await ValidatePurchaseOrderAccessAsync(userId, companyId);
        var status = input.Status?.Trim();
        if (!string.IsNullOrEmpty(status) && !SupplierVisiblePurchaseOrderStatuses.Contains(status))
            throw new UserFriendlyException("不支持查询该采购订单状态。");

        RefAsync<int> total = 0;
        var items = await GetSupplierPurchaseOrderQuery(companyId)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), order => order.OrderNo.Contains(input.Keyword!.Trim()))
            .WhereIF(!string.IsNullOrEmpty(status), order => order.Status == status)
            .OrderBy(order => order.OrderDate, OrderByType.Desc)
            .OrderBy(order => order.Id, OrderByType.Desc)
            .Select(order => new PartnerPurchaseOrderListDto
            {
                Id = order.Id,
                OrderNo = order.OrderNo,
                SupplierName = order.SupplierName,
                Status = order.Status,
                Revision = order.Revision,
                CurrencyId = order.CurrencyId,
                CurrencyCode = SqlFunc.Subqueryable<ErpCurrency>().Where(currency => currency.Id == order.CurrencyId).Select(currency => currency.Code),
                OrderDate = order.OrderDate,
                ExpectedDate = order.ExpectedDate,
                ApprovedAt = order.ApprovedAt
            })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);

        return new(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PartnerPurchaseOrderDetailDto> GetPurchaseOrderDetailAsync(Guid userId, Guid companyId, Guid orderId)
    {
        await ValidatePurchaseOrderAccessAsync(userId, companyId);
        var detail = await GetSupplierPurchaseOrderQuery(companyId)
            .Where(order => order.Id == orderId)
            .Select(order => new PartnerPurchaseOrderDetailDto
            {
                Id = order.Id,
                OrderNo = order.OrderNo,
                SupplierName = order.SupplierName,
                Status = order.Status,
                Revision = order.Revision,
                CurrencyId = order.CurrencyId,
                CurrencyCode = SqlFunc.Subqueryable<ErpCurrency>().Where(currency => currency.Id == order.CurrencyId).Select(currency => currency.Code),
                OrderDate = order.OrderDate,
                ExpectedDate = order.ExpectedDate,
                ApprovedAt = order.ApprovedAt
            })
            .FirstAsync() ?? throw new UserFriendlyException("采购订单不存在或无权访问。");

        detail.Items = await db.Queryable<ErpPurchaseOrderItem, ErpUom>((item, uom) => new JoinQueryInfos(
                JoinType.Left, item.UomId == uom.Id))
            .Where((item, uom) => item.OrderId == orderId)
            .OrderBy((item, uom) => item.LineNo)
            .Select((item, uom) => new PartnerPurchaseOrderItemDto
            {
                Id = item.Id,
                LineNo = item.LineNo,
                MaterialId = item.MaterialId,
                MaterialName = item.MaterialName,
                Specification = item.Specification,
                UomId = item.UomId,
                UomName = uom.Name,
                OrderedQty = item.OrderedQty,
                ReceivedQty = item.ReceivedQty,
                UnitPrice = item.UnitPrice,
                TaxRate = item.TaxRate,
                ExpectedDate = item.ExpectedDate
            })
            .ToListAsync();
        return detail;
    }

    private async Task ValidatePurchaseOrderAccessAsync(Guid userId, Guid companyId)
    {
        await ValidateAndGetMemberWithRolesAsync(userId, companyId);
        if (!await db.Queryable<PartnerCompany>().AnyAsync(company => company.Id == companyId && company.Status == PartnerCompanyStatuses.Active))
            throw new UserFriendlyException("当前企业未启用供应商协作。");
        if (!await db.Queryable<PartnerCompanyBinding>().AnyAsync(binding => binding.CompanyId == companyId &&
                binding.BindingType == PartnerBindingTypes.Supplier && binding.Status == "active"))
            throw new UserFriendlyException("当前企业未绑定任何有效供应商身份。");
    }

    private ISugarQueryable<ErpPurchaseOrder> GetSupplierPurchaseOrderQuery(Guid companyId)
    {
        var visibleStatuses = SupplierVisiblePurchaseOrderStatuses;
        return db.Queryable<ErpPurchaseOrder>()
            .Where(order => visibleStatuses.Contains(order.Status) && order.ApprovedAt.HasValue)
            .Where(order => SqlFunc.Subqueryable<PartnerCompanyBinding>()
                .Where(binding => binding.CompanyId == companyId && binding.BindingType == PartnerBindingTypes.Supplier &&
                    binding.Status == "active" && binding.OrgId == order.OrgId && binding.BusinessId == order.SupplierId)
                .Any());
    }

    public async Task<List<MyCompanyDto>> GetMyCompaniesAsync(Guid userId)
    {
        var members = await db.Queryable<PartnerCompanyMember, PartnerCompany>((m, c) => new JoinQueryInfos(
                JoinType.Inner, m.CompanyId == c.Id))
            .Where((m, c) => m.UserId == userId && m.Status == PartnerMemberStatuses.Active && c.Status != PartnerCompanyStatuses.Closed)
            .OrderBy((m, c) => m.CreatedAt, OrderByType.Desc)
            .Select((m, c) => new
            {
                MemberId = m.Id,
                CompanyId = c.Id,
                CompanyName = c.Name,
                c.UnifiedCreditCode,
                c.Status,
                m.IsOwner,
                m.CreatedAt
            })
            .ToListAsync();

        if (members.Count == 0) return [];

        var memberIds = members.Select(x => x.MemberId).ToList();
        var roles = await db.Queryable<PartnerMemberRole>()
            .Where(x => memberIds.Contains(x.MemberId))
            .ToListAsync();
        var roleGroup = roles.GroupBy(x => x.MemberId).ToDictionary(g => g.Key, g => g.Select(r => r.RoleCode).ToList());

        return members.Select(x => new MyCompanyDto
        {
            CompanyId = x.CompanyId,
            CompanyName = x.CompanyName,
            UnifiedCreditCode = x.UnifiedCreditCode,
            Status = x.Status,
            IsOwner = x.IsOwner,
            Roles = roleGroup.GetValueOrDefault(x.MemberId, []),
            JoinedAt = x.CreatedAt
        }).ToList();
    }

    public async Task<PartnerContextDto> GetContextAsync(Guid userId, Guid companyId)
    {
        var (member, roles) = await ValidateAndGetMemberWithRolesAsync(userId, companyId);

        var company = await db.Queryable<PartnerCompany>().InSingleAsync(companyId)
            ?? throw new UserFriendlyException("企业不存在。");

        var bindings = await db.Queryable<PartnerCompanyBinding>()
            .Where(x => x.CompanyId == companyId && x.Status == "active")
            .ToListAsync();

        var bindingDtos = bindings.Select(b => new PartnerBindingSummaryDto
        {
            Id = b.Id,
            OrgId = b.OrgId,
            BindingType = b.BindingType,
            BusinessId = b.BusinessId,
            Status = b.Status
        }).ToList();

        var allowedModules = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "workbench", "company" };
        if (bindings.Any(b => b.BindingType == PartnerBindingTypes.Supplier))
        {
            allowedModules.Add("rfq");
            allowedModules.Add("quotation");
            allowedModules.Add("purchase_order");
            allowedModules.Add("delivery_notice");
            allowedModules.Add("receipt");
            allowedModules.Add("invoice");
        }
        if (bindings.Any(b => b.BindingType == PartnerBindingTypes.Customer))
        {
            allowedModules.Add("customer_order");
            allowedModules.Add("customer_delivery");
        }

        return new PartnerContextDto
        {
            CompanyId = company.Id,
            CompanyName = company.Name,
            Status = company.Status,
            IsOwner = member.IsOwner,
            Roles = roles,
            Bindings = bindingDtos,
            AllowedModules = allowedModules.ToList()
        };
    }

    public async Task<PartnerCompanyDto> GetCompanyAsync(Guid userId, Guid companyId)
    {
        await ValidateAndGetMemberWithRolesAsync(userId, companyId);

        var company = await db.Queryable<PartnerCompany>().InSingleAsync(companyId)
            ?? throw new UserFriendlyException("企业不存在。");

        return new PartnerCompanyDto
        {
            Id = company.Id,
            Name = company.Name,
            UnifiedCreditCode = company.UnifiedCreditCode,
            CountryCode = company.CountryCode,
            ContactName = company.ContactName,
            Phone = company.Phone,
            Email = company.Email,
            Address = company.Address,
            Status = company.Status,
            CreatedAt = company.CreatedAt
        };
    }

    public async Task UpdateCompanyAsync(Guid userId, Guid companyId, UpdatePartnerCompanyInput input)
    {
        var (member, roles) = await ValidateAndGetMemberWithRolesAsync(userId, companyId);
        if (!member.IsOwner && !roles.Contains(PartnerRoles.Admin))
            throw new UserFriendlyException("只有企业负责人(Owner)或管理员(Admin)可以修改企业信息。");

        var company = await db.Queryable<PartnerCompany>().InSingleAsync(companyId)
            ?? throw new UserFriendlyException("企业不存在。");

        if (company.Status == PartnerCompanyStatuses.Closed)
            throw new UserFriendlyException("企业已注销，无法编辑。");

        await db.Updateable<PartnerCompany>()
            .SetColumns(c => new PartnerCompany
            {
                ContactName = input.ContactName != null ? input.ContactName.Trim() : c.ContactName,
                Phone = input.Phone != null ? input.Phone.Trim() : c.Phone,
                Email = input.Email != null ? input.Email.Trim() : c.Email,
                Address = input.Address != null ? input.Address.Trim() : c.Address,
                UpdatedAt = DateTime.UtcNow
            })
            .Where(c => c.Id == companyId)
            .ExecuteCommandAsync();
    }

    public async Task<List<PartnerMemberDto>> GetMembersAsync(Guid userId, Guid companyId)
    {
        var (currentMember, roles) = await ValidateAndGetMemberWithRolesAsync(userId, companyId);
        if (!currentMember.IsOwner && !roles.Contains(PartnerRoles.Admin))
            throw new UserFriendlyException("只有企业负责人或管理员可查看成员清单。");

        var members = await db.Queryable<PartnerCompanyMember, SUser>((m, u) => new JoinQueryInfos(
                JoinType.Inner, m.UserId == u.Id))
            .Where((m, u) => m.CompanyId == companyId)
            .OrderBy((m, u) => m.CreatedAt, OrderByType.Asc)
            .Select((m, u) => new
            {
                Member = m,
                u.Account
            })
            .ToListAsync();

        if (members.Count == 0) return [];

        var memberIds = members.Select(x => x.Member.Id).ToList();
        var allRoles = await db.Queryable<PartnerMemberRole>()
            .Where(x => memberIds.Contains(x.MemberId))
            .ToListAsync();
        var roleGroup = allRoles.GroupBy(x => x.MemberId).ToDictionary(g => g.Key, g => g.Select(r => r.RoleCode).ToList());

        return members.Select(x => new PartnerMemberDto
        {
            MemberId = x.Member.Id,
            UserId = x.Member.UserId,
            Account = x.Account,
            DisplayName = x.Member.DisplayName,
            Title = x.Member.Title,
            Mobile = x.Member.Mobile,
            Email = x.Member.Email,
            IsOwner = x.Member.IsOwner,
            Status = x.Member.Status,
            Roles = roleGroup.GetValueOrDefault(x.Member.Id, []),
            CreatedAt = x.Member.CreatedAt
        }).ToList();
    }

    public async Task<PartnerInvitationResultDto> CreateInvitationAsync(Guid userId, Guid companyId, CreateMemberInvitationInput input)
    {
        var (currentMember, roles) = await ValidateAndGetMemberWithRolesAsync(userId, companyId);
        if (!currentMember.IsOwner && !roles.Contains(PartnerRoles.Admin))
            throw new UserFriendlyException("只有企业负责人或管理员可以邀请新成员。");

        if (!PartnerRoles.AreAllValid(input.RoleCodes))
            throw new UserFriendlyException("指定的角色包含无效角色码。");

        var rawToken = $"{Guid.NewGuid():N}{Guid.NewGuid():N}";
        var tokenHash = ComputeHash(rawToken);
        var expiresAt = DateTime.UtcNow.AddDays(7);

        var invitation = new PartnerInvitation
        {
            Id = IdGenerator.New(),
            CompanyId = companyId,
            InviteeEmail = input.InviteeEmail?.Trim(),
            InviteeMobile = input.InviteeMobile?.Trim(),
            TokenHash = tokenHash,
            RoleCodes = input.RoleCodes.Select(r => r.Trim().ToLowerInvariant()).Distinct().ToList(),
            Status = PartnerInvitationStatuses.Pending,
            ExpiresAt = expiresAt,
            InvitedBy = userId,
            CreatedAt = DateTime.UtcNow
        };

        await db.Insertable(invitation).ExecuteCommandAsync();

        return new PartnerInvitationResultDto
        {
            InvitationId = invitation.Id,
            Token = rawToken,
            ExpiresAt = expiresAt
        };
    }

    public async Task RevokeInvitationAsync(Guid userId, Guid companyId, Guid invitationId)
    {
        var (currentMember, roles) = await ValidateAndGetMemberWithRolesAsync(userId, companyId);
        if (!currentMember.IsOwner && !roles.Contains(PartnerRoles.Admin))
            throw new UserFriendlyException("只有企业负责人或管理员可以撤销邀请。");

        var invitation = await db.Queryable<PartnerInvitation>().InSingleAsync(invitationId)
            ?? throw new UserFriendlyException("邀请不存在。");

        if (invitation.CompanyId != companyId)
            throw new UserFriendlyException("邀请不属于当前企业。");

        if (invitation.Status != PartnerInvitationStatuses.Pending)
            throw new UserFriendlyException("该邀请已处理或已失效，无法撤销。");

        await db.Updateable<PartnerInvitation>()
            .SetColumns(x => new PartnerInvitation { Status = PartnerInvitationStatuses.Revoked })
            .Where(x => x.Id == invitationId)
            .ExecuteCommandAsync();
    }

    public async Task<Guid> AcceptInvitationAsync(Guid userId, string token)
    {
        if (string.IsNullOrWhiteSpace(token))
            throw new UserFriendlyException("邀请凭据不能为空。");

        var tokenHash = ComputeHash(token.Trim());
        var invitation = await db.Queryable<PartnerInvitation>()
            .FirstAsync(x => x.TokenHash == tokenHash)
            ?? throw new UserFriendlyException("邀请不存在或链接无效。");

        if (invitation.Status != PartnerInvitationStatuses.Pending)
            throw new UserFriendlyException("该邀请已被接受或已失效。");

        if (invitation.ExpiresAt <= DateTime.UtcNow)
        {
            await db.Updateable<PartnerInvitation>()
                .SetColumns(x => new PartnerInvitation { Status = PartnerInvitationStatuses.Expired })
                .Where(x => x.Id == invitation.Id)
                .ExecuteCommandAsync();
            throw new UserFriendlyException("邀请已过期。");
        }

        var company = await db.Queryable<PartnerCompany>().InSingleAsync(invitation.CompanyId)
            ?? throw new UserFriendlyException("关联企业不存在。");

        var user = await db.Queryable<SUser>().InSingleAsync(userId)
            ?? throw new UserFriendlyException("用户不存在。");

        var existingMember = await db.Queryable<PartnerCompanyMember>()
            .FirstAsync(x => x.CompanyId == invitation.CompanyId && x.UserId == userId);

        var now = DateTime.UtcNow;

        await unitOfWork.BeginAsync();
        try
        {
            Guid memberId;
            var isOwnerRole = invitation.RoleCodes.Contains(PartnerRoles.Owner);

            if (existingMember == null)
            {
                memberId = IdGenerator.New();
                var newMember = new PartnerCompanyMember
                {
                    Id = memberId,
                    CompanyId = invitation.CompanyId,
                    UserId = userId,
                    DisplayName = !string.IsNullOrWhiteSpace(user.Account) ? user.Account : "协作成员",
                    IsOwner = isOwnerRole,
                    Status = PartnerMemberStatuses.Active,
                    CreatedAt = now
                };
                await db.Insertable(newMember).ExecuteCommandAsync();

                var roleEntities = invitation.RoleCodes.Select(rc => new PartnerMemberRole
                {
                    Id = IdGenerator.New(),
                    MemberId = memberId,
                    RoleCode = rc,
                    CreatedBy = invitation.InvitedBy,
                    CreatedAt = now
                }).ToList();
                if (roleEntities.Count > 0)
                {
                    await db.Insertable(roleEntities).ExecuteCommandAsync();
                }
            }
            else
            {
                memberId = existingMember.Id;
                existingMember.Status = PartnerMemberStatuses.Active;
                if (isOwnerRole) existingMember.IsOwner = true;
                existingMember.UpdatedAt = now;
                await db.Updateable(existingMember).ExecuteCommandAsync();

                var currentRoles = await db.Queryable<PartnerMemberRole>()
                    .Where(x => x.MemberId == memberId)
                    .Select(x => x.RoleCode)
                    .ToListAsync();

                var newRolesToAdd = invitation.RoleCodes
                    .Except(currentRoles, StringComparer.OrdinalIgnoreCase)
                    .Select(rc => new PartnerMemberRole
                    {
                        Id = IdGenerator.New(),
                        MemberId = memberId,
                        RoleCode = rc,
                        CreatedBy = invitation.InvitedBy,
                        CreatedAt = now
                    }).ToList();

                if (newRolesToAdd.Count > 0)
                {
                    await db.Insertable(newRolesToAdd).ExecuteCommandAsync();
                }
            }

            // 若企业处于 pending 且已有有效 Owner 加入，自动将企业激活为 active
            if (company.Status == PartnerCompanyStatuses.Pending)
            {
                var hasActiveOwner = await db.Queryable<PartnerCompanyMember>()
                    .AnyAsync(m => m.CompanyId == company.Id && m.IsOwner && m.Status == PartnerMemberStatuses.Active);
                if (hasActiveOwner || isOwnerRole)
                {
                    await db.Updateable<PartnerCompany>()
                        .SetColumns(c => new PartnerCompany { Status = PartnerCompanyStatuses.Active, UpdatedAt = now })
                        .Where(c => c.Id == company.Id)
                        .ExecuteCommandAsync();
                }
            }

            // 更新邀请单状态
            await db.Updateable<PartnerInvitation>()
                .SetColumns(i => new PartnerInvitation
                {
                    Status = PartnerInvitationStatuses.Accepted,
                    AcceptedBy = userId,
                    AcceptedAt = now
                })
                .Where(i => i.Id == invitation.Id)
                .ExecuteCommandAsync();

            await unitOfWork.CommitAsync();
            return company.Id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task UpdateMemberRolesAsync(Guid userId, Guid companyId, Guid memberId, UpdateMemberRolesInput input)
    {
        var (currentMember, callerRoles) = await ValidateAndGetMemberWithRolesAsync(userId, companyId);
        if (!currentMember.IsOwner && !callerRoles.Contains(PartnerRoles.Admin))
            throw new UserFriendlyException("只有企业负责人或管理员可以调整成员角色。");

        if (!PartnerRoles.AreAllValid(input.RoleCodes))
            throw new UserFriendlyException("包含无效的角色代码。");

        var targetMember = await db.Queryable<PartnerCompanyMember>().InSingleAsync(memberId)
            ?? throw new UserFriendlyException("成员不存在。");

        if (targetMember.CompanyId != companyId)
            throw new UserFriendlyException("该成员不属于当前企业。");

        var willBeOwner = input.RoleCodes.Contains(PartnerRoles.Owner);

        // 核心安全规则：最后一位 Owner 保护
        if (targetMember.IsOwner && !willBeOwner)
        {
            var otherActiveOwnerCount = await db.Queryable<PartnerCompanyMember>()
                .CountAsync(m => m.CompanyId == companyId && m.Id != memberId && m.IsOwner && m.Status == PartnerMemberStatuses.Active);
            if (otherActiveOwnerCount == 0)
                throw new UserFriendlyException("企业必须保留至少一位负责人(Owner)，不可降权或移除最后一位 Owner。");
        }

        var now = DateTime.UtcNow;
        var distinctRoles = input.RoleCodes.Select(r => r.Trim().ToLowerInvariant()).Distinct().ToList();

        await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<PartnerMemberRole>().Where(r => r.MemberId == memberId).ExecuteCommandAsync();

            var newRoles = distinctRoles.Select(r => new PartnerMemberRole
            {
                Id = IdGenerator.New(),
                MemberId = memberId,
                RoleCode = r,
                CreatedBy = userId,
                CreatedAt = now
            }).ToList();

            if (newRoles.Count > 0)
            {
                await db.Insertable(newRoles).ExecuteCommandAsync();
            }

            await db.Updateable<PartnerCompanyMember>()
                .SetColumns(m => new PartnerCompanyMember { IsOwner = willBeOwner, UpdatedAt = now })
                .Where(m => m.Id == memberId)
                .ExecuteCommandAsync();

            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task DisableMemberAsync(Guid userId, Guid companyId, Guid memberId)
    {
        var (currentMember, callerRoles) = await ValidateAndGetMemberWithRolesAsync(userId, companyId);
        if (!currentMember.IsOwner && !callerRoles.Contains(PartnerRoles.Admin))
            throw new UserFriendlyException("只有企业负责人或管理员可以停用成员。");

        var targetMember = await db.Queryable<PartnerCompanyMember>().InSingleAsync(memberId)
            ?? throw new UserFriendlyException("成员不存在。");

        if (targetMember.CompanyId != companyId)
            throw new UserFriendlyException("该成员不属于当前企业。");

        // 最后一位 Owner 保护
        if (targetMember.IsOwner)
        {
            var otherActiveOwnerCount = await db.Queryable<PartnerCompanyMember>()
                .CountAsync(m => m.CompanyId == companyId && m.Id != memberId && m.IsOwner && m.Status == PartnerMemberStatuses.Active);
            if (otherActiveOwnerCount == 0)
                throw new UserFriendlyException("不可停用企业最后一位负责人(Owner)。");
        }

        await db.Updateable<PartnerCompanyMember>()
            .SetColumns(m => new PartnerCompanyMember
            {
                Status = PartnerMemberStatuses.Disabled,
                UpdatedAt = DateTime.UtcNow
            })
            .Where(m => m.Id == memberId)
            .ExecuteCommandAsync();
    }

    private async Task<(PartnerCompanyMember Member, List<string> Roles)> ValidateAndGetMemberWithRolesAsync(Guid userId, Guid companyId)
    {
        var member = await db.Queryable<PartnerCompanyMember>()
            .FirstAsync(m => m.CompanyId == companyId && m.UserId == userId && m.Status == PartnerMemberStatuses.Active)
            ?? throw new UserFriendlyException("您不是该企业的有效成员或无权访问该企业。");

        var roles = await db.Queryable<PartnerMemberRole>()
            .Where(r => r.MemberId == member.Id)
            .Select(r => r.RoleCode)
            .ToListAsync();

        return (member, roles);
    }

    // ==========================================
    // RFQ / 询价与报价 (SIDE-PP04)
    // ==========================================

    public async Task<List<PartnerRfqListDto>> GetRfqsAsync(Guid userId, Guid companyId)
    {
        var (_, _, supplierIds) = await ValidateAndGetSupplierScopeAsync(userId, companyId, requireCommercialRole: false);

        var invitations = await db.Queryable<ErpInquirySupplier>()
            .Where(x => supplierIds.Contains(x.SupplierId))
            .ToListAsync();
        if (invitations.Count == 0) return [];

        var inquiryIds = invitations.Select(x => x.InquiryId).Distinct().ToList();
        var inquiries = await db.Queryable<ErpInquiry>()
            .Where(x => inquiryIds.Contains(x.Id) && x.Status != "DRAFT")
            .ToListAsync();
        if (inquiries.Count == 0) return [];

        var suppliers = await db.Queryable<ErpSupplier>()
            .Where(x => supplierIds.Contains(x.Id))
            .ToListAsync();
        var supplierMap = suppliers.ToDictionary(x => x.Id, x => x.Name);
        var inquiryMap = inquiries.ToDictionary(x => x.Id);

        var quotations = await db.Queryable<ErpSupplierQuotation>()
            .Where(x => inquiryIds.Contains(x.InquiryId) && supplierIds.Contains(x.SupplierId))
            .OrderBy(x => x.VersionNo, OrderByType.Desc)
            .ToListAsync();
        var quoteMap = quotations.GroupBy(x => (x.InquiryId, x.SupplierId))
            .ToDictionary(g => g.Key, g => g.First());

        var result = new List<PartnerRfqListDto>();
        foreach (var inv in invitations)
        {
            if (!inquiryMap.TryGetValue(inv.InquiryId, out var inquiry)) continue;
            quoteMap.TryGetValue((inv.InquiryId, inv.SupplierId), out var latestQuote);

            result.Add(new PartnerRfqListDto
            {
                InquiryId = inquiry.Id,
                InquiryNo = inquiry.InquiryNo,
                Title = inquiry.Title,
                QuoteDeadlineAt = inquiry.QuoteDeadlineAt,
                Status = inquiry.Status,
                PublishedAt = inquiry.PublishedAt,
                SupplierId = inv.SupplierId,
                SupplierName = supplierMap.GetValueOrDefault(inv.SupplierId, string.Empty),
                ResponseStatus = inv.ResponseStatus,
                RespondedAt = inv.RespondedAt,
                HasQuotation = latestQuote != null,
                QuotationStatus = latestQuote?.Status,
                QuotationVersionNo = latestQuote?.VersionNo
            });
        }

        return result.OrderByDescending(x => x.PublishedAt ?? DateTime.MinValue)
            .ThenByDescending(x => x.InquiryNo)
            .ToList();
    }

    public async Task<PartnerRfqDetailDto> GetRfqDetailAsync(Guid userId, Guid companyId, Guid inquiryId)
    {
        var (_, _, supplierIds) = await ValidateAndGetSupplierScopeAsync(userId, companyId, requireCommercialRole: false);

        var invitation = await db.Queryable<ErpInquirySupplier>()
            .FirstAsync(x => x.InquiryId == inquiryId && supplierIds.Contains(x.SupplierId))
            ?? throw new UserFriendlyException("未找到该询价对本企业的邀请记录。");

        var inquiry = await db.Queryable<ErpInquiry>()
            .FirstAsync(x => x.Id == inquiryId && x.Status != "DRAFT")
            ?? throw new UserFriendlyException("询价单不存在或尚未发布。");

        var supplier = await db.Queryable<ErpSupplier>()
            .FirstAsync(x => x.Id == invitation.SupplierId);

        var inquiryItems = await db.Queryable<ErpInquiryItem>()
            .Where(x => x.InquiryId == inquiryId)
            .OrderBy(x => x.LineNo)
            .ToListAsync();

        var materialIds = inquiryItems.Select(x => x.MaterialId).Distinct().ToList();
        var materials = materialIds.Count == 0 ? [] : await db.Queryable<ErpMaterial>()
            .Where(x => materialIds.Contains(x.Id))
            .ToListAsync();
        var materialMap = materials.ToDictionary(x => x.Id);

        var uomIds = inquiryItems.Select(x => x.UomId).Distinct().ToList();
        var uoms = uomIds.Count == 0 ? [] : await db.Queryable<ErpUom>()
            .Where(x => uomIds.Contains(x.Id))
            .ToListAsync();
        var uomMap = uoms.ToDictionary(x => x.Id);

        var itemDtos = inquiryItems.Select(item =>
        {
            materialMap.TryGetValue(item.MaterialId, out var mat);
            uomMap.TryGetValue(item.UomId, out var uom);
            return new PartnerRfqItemDto
            {
                InquiryItemId = item.Id,
                LineNo = item.LineNo,
                MaterialId = item.MaterialId,
                MaterialCode = mat?.Code ?? string.Empty,
                MaterialName = mat?.Name ?? string.Empty,
                Specification = mat?.Specification,
                UomId = item.UomId,
                UomName = uom?.Name ?? string.Empty,
                Quantity = item.Quantity,
                RequiredDate = item.RequiredDate,
                Remark = item.Remark
            };
        }).ToList();

        var latestQuote = await db.Queryable<ErpSupplierQuotation>()
            .Where(x => x.InquiryId == inquiryId && x.SupplierId == invitation.SupplierId)
            .OrderBy(x => x.VersionNo, OrderByType.Desc)
            .FirstAsync();

        PartnerQuotationDto? quoteDto = null;
        if (latestQuote != null)
        {
            var quoteItems = await db.Queryable<ErpSupplierQuotationItem>()
                .Where(x => x.QuotationId == latestQuote.Id)
                .ToListAsync();

            quoteDto = new PartnerQuotationDto
            {
                QuotationId = latestQuote.Id,
                QuotationNo = latestQuote.QuotationNo,
                InquiryId = latestQuote.InquiryId,
                SupplierId = latestQuote.SupplierId,
                VersionNo = latestQuote.VersionNo,
                Status = latestQuote.Status,
                Revision = latestQuote.Revision,
                CurrencyId = latestQuote.CurrencyId,
                ValidUntil = latestQuote.ValidUntil,
                SubmittedAt = latestQuote.SubmittedAt,
                Items = quoteItems.Select(qi =>
                {
                    var taxAmt = Math.Round(qi.Quantity * qi.UnitPrice * qi.TaxRate, 2, MidpointRounding.AwayFromZero);
                    var totalAmt = Math.Round(qi.Quantity * qi.UnitPrice + taxAmt, 2, MidpointRounding.AwayFromZero);
                    return new PartnerQuotationItemDto
                    {
                        Id = qi.Id,
                        InquiryItemId = qi.InquiryItemId,
                        Quantity = qi.Quantity,
                        UnitPrice = qi.UnitPrice,
                        TaxRate = qi.TaxRate,
                        TaxAmount = taxAmt,
                        TotalAmount = totalAmt,
                        DeliveryDate = qi.DeliveryDate,
                        Remark = qi.Remark
                    };
                }).ToList()
            };
        }

        return new PartnerRfqDetailDto
        {
            InquiryId = inquiry.Id,
            InquiryNo = inquiry.InquiryNo,
            Title = inquiry.Title,
            QuoteDeadlineAt = inquiry.QuoteDeadlineAt,
            Status = inquiry.Status,
            PublishedAt = inquiry.PublishedAt,
            SupplierId = invitation.SupplierId,
            SupplierName = supplier?.Name ?? string.Empty,
            ResponseStatus = invitation.ResponseStatus,
            RespondedAt = invitation.RespondedAt,
            ResponseReason = invitation.ResponseReason,
            Items = itemDtos,
            LatestQuotation = quoteDto
        };
    }

    public async Task DeclineRfqAsync(Guid userId, Guid companyId, Guid inquiryId, PartnerDeclineRfqInput input)
    {
        var (_, _, supplierIds) = await ValidateAndGetSupplierScopeAsync(userId, companyId, requireCommercialRole: true);

        var invitation = await db.Queryable<ErpInquirySupplier>()
            .FirstAsync(x => x.InquiryId == inquiryId && supplierIds.Contains(x.SupplierId))
            ?? throw new UserFriendlyException("未找到该询价对本企业的邀请记录。");

        var inquiry = await db.Queryable<ErpInquiry>().InSingleAsync(inquiryId);
        if (inquiry == null || inquiry.Status != "PUBLISHED")
            throw new UserFriendlyException("询价单未处于有效发布状态。");

        if (inquiry.QuoteDeadlineAt.HasValue && inquiry.QuoteDeadlineAt.Value <= DateTime.UtcNow)
            throw new UserFriendlyException("询价报价已截止，无法操作。");

        if (invitation.ResponseStatus == "DECLINED")
            throw new UserFriendlyException("该询价单已处于已拒绝状态。");

        if (invitation.ResponseStatus == "RESPONDED")
            throw new UserFriendlyException("本企业已提交报价，不可拒绝询价。");

        if (await db.Queryable<ErpSupplierQuotation>()
                .AnyAsync(x => x.InquiryId == inquiryId && x.SupplierId == invitation.SupplierId && x.Status == "SUBMITTED"))
            throw new UserFriendlyException("本企业已提交报价，不可拒绝询价。");

        var now = DateTime.UtcNow;
        await db.Updateable<ErpInquirySupplier>()
            .SetColumns(x => new ErpInquirySupplier
            {
                ResponseStatus = "DECLINED",
                RespondedAt = now,
                ResponseReason = input.Reason.Trim(),
                UpdatedAt = now
            })
            .Where(x => x.InquiryId == inquiryId && x.SupplierId == invitation.SupplierId)
            .ExecuteCommandAsync();
    }

    public async Task<PartnerQuotationDto> SaveQuotationDraftAsync(Guid userId, Guid companyId, Guid inquiryId, PartnerSaveQuotationInput input)
    {
        var (_, _, supplierIds) = await ValidateAndGetSupplierScopeAsync(userId, companyId, requireCommercialRole: true);

        var invitation = await db.Queryable<ErpInquirySupplier>()
            .FirstAsync(x => x.InquiryId == inquiryId && supplierIds.Contains(x.SupplierId))
            ?? throw new UserFriendlyException("未找到该询价对本企业的邀请记录。");

        if (invitation.ResponseStatus == "DECLINED")
            throw new UserFriendlyException("当前企业已拒绝该询价单，无法保存报价。");

        var inquiry = await db.Queryable<ErpInquiry>()
            .FirstAsync(x => x.Id == inquiryId && x.Status == "PUBLISHED")
            ?? throw new UserFriendlyException("询价单未处于有效发布状态。");

        if (inquiry.QuoteDeadlineAt.HasValue && inquiry.QuoteDeadlineAt.Value <= DateTime.UtcNow)
            throw new UserFriendlyException("询价报价已截止，无法保存报价草稿。");

        if (await db.Queryable<ErpInquiryAwardCommand>().AnyAsync(x => x.InquiryId == inquiryId))
            throw new UserFriendlyException("询价单已开始定标，不能新增或修改报价。");

        if (!await db.Queryable<ErpCurrency>().AnyAsync(x => x.Id == input.CurrencyId && x.Enabled))
            throw new UserFriendlyException("币种不存在或已停用。");

        if (input.Items.Count == 0)
            throw new UserFriendlyException("报价明细不能为空。");

        if (input.Items.Select(x => x.InquiryItemId).Distinct().Count() != input.Items.Count)
            throw new UserFriendlyException("报价明细行包含重复的询价项。");

        var inquiryItems = await db.Queryable<ErpInquiryItem>().Where(x => x.InquiryId == inquiryId).ToListAsync();
        var inquiryItemMap = inquiryItems.ToDictionary(x => x.Id);

        if (input.Items.Any(x => !inquiryItemMap.ContainsKey(x.InquiryItemId)))
            throw new UserFriendlyException("报价包含不属于该询价的明细项。");

        if (input.Items.Any(x => x.UnitPrice < 0))
            throw new UserFriendlyException("报价单价不能小于0。");

        await unitOfWork.BeginAsync();
        try
        {
            var now = DateTime.UtcNow;
            var existingDraft = await db.Queryable<ErpSupplierQuotation>()
                .FirstAsync(x => x.InquiryId == inquiryId && x.SupplierId == invitation.SupplierId && x.Status == "DRAFT");

            var validUntil = input.ValidUntil?.Date;
            Guid quoteId;
            string quoteNo;
            int versionNo;
            int revision;
            Guid? supersedesId;

            if (existingDraft != null)
            {
                if (input.ExpectedRevision != 0 && existingDraft.Revision != input.ExpectedRevision)
                    throw new UserFriendlyException("报价单已被其他人修改，请刷新后重试。");

                quoteId = existingDraft.Id;
                quoteNo = existingDraft.QuotationNo;
                versionNo = existingDraft.VersionNo;
                revision = existingDraft.Revision + 1;
                supersedesId = existingDraft.SupersedesId;

                var changed = await db.Updateable<ErpSupplierQuotation>()
                    .SetColumns(x => new ErpSupplierQuotation
                    {
                        CurrencyId = input.CurrencyId,
                        ValidUntil = validUntil,
                        Revision = revision,
                        UpdatedAt = now
                    })
                    .Where(x => x.Id == quoteId && x.Revision == existingDraft.Revision)
                    .ExecuteCommandAsync();
                if (changed == 0) throw new UserFriendlyException("报价单已被其他人修改，请刷新后重试。");

                await db.Deleteable<ErpSupplierQuotationItem>()
                    .Where(x => x.QuotationId == quoteId)
                    .ExecuteCommandAsync();
            }
            else
            {
                var previous = await db.Queryable<ErpSupplierQuotation>()
                    .Where(x => x.InquiryId == inquiryId && x.SupplierId == invitation.SupplierId)
                    .OrderBy(x => x.VersionNo, OrderByType.Desc)
                    .FirstAsync();

                quoteId = IdGenerator.New();
                quoteNo = $"QT{now:yyyyMMdd}{quoteId.ToString("N")[16..]}";
                versionNo = (previous?.VersionNo ?? 0) + 1;
                revision = 0;
                supersedesId = previous?.Id;

                await db.Insertable(new ErpSupplierQuotation
                {
                    Id = quoteId,
                    OrgId = inquiry.OrgId,
                    QuotationNo = quoteNo,
                    InquiryId = inquiryId,
                    SupplierId = invitation.SupplierId,
                    VersionNo = versionNo,
                    Source = "portal",
                    SupersedesId = supersedesId,
                    CurrencyId = input.CurrencyId,
                    ValidUntil = input.ValidUntil?.Date,
                    Status = "DRAFT",
                    Revision = 0,
                    EnteredBy = userId,
                    CreatedAt = now
                }).ExecuteCommandAsync();
            }

            var quoteItems = input.Items.Select(x =>
            {
                var taxRate = x.TaxRate > 1 ? x.TaxRate / 100m : x.TaxRate;
                if (taxRate is < 0 or > 1) throw new UserFriendlyException("税率必须在 0 到 100% 之间。");
                return new ErpSupplierQuotationItem
                {
                    Id = IdGenerator.New(),
                    QuotationId = quoteId,
                    InquiryItemId = x.InquiryItemId,
                    Quantity = inquiryItemMap[x.InquiryItemId].Quantity,
                    UnitPrice = x.UnitPrice,
                    TaxRate = taxRate,
                    DeliveryDate = x.DeliveryDate?.Date,
                    Remark = string.IsNullOrWhiteSpace(x.Remark) ? null : x.Remark.Trim()
                };
            }).ToList();

            await db.Insertable(quoteItems).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();

            return new PartnerQuotationDto
            {
                QuotationId = quoteId,
                QuotationNo = quoteNo,
                InquiryId = inquiryId,
                SupplierId = invitation.SupplierId,
                VersionNo = versionNo,
                Status = "DRAFT",
                Revision = revision,
                CurrencyId = input.CurrencyId,
                ValidUntil = input.ValidUntil?.Date,
                SubmittedAt = null,
                Items = quoteItems.Select(qi =>
                {
                    var taxAmt = Math.Round(qi.Quantity * qi.UnitPrice * qi.TaxRate, 2, MidpointRounding.AwayFromZero);
                    var totalAmt = Math.Round(qi.Quantity * qi.UnitPrice + taxAmt, 2, MidpointRounding.AwayFromZero);
                    return new PartnerQuotationItemDto
                    {
                        Id = qi.Id,
                        InquiryItemId = qi.InquiryItemId,
                        Quantity = qi.Quantity,
                        UnitPrice = qi.UnitPrice,
                        TaxRate = qi.TaxRate,
                        TaxAmount = taxAmt,
                        TotalAmount = totalAmt,
                        DeliveryDate = qi.DeliveryDate,
                        Remark = qi.Remark
                    };
                }).ToList()
            };
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<PartnerQuotationDto> SubmitQuotationAsync(Guid userId, Guid companyId, Guid inquiryId, PartnerSubmitQuotationInput input)
    {
        var (_, _, supplierIds) = await ValidateAndGetSupplierScopeAsync(userId, companyId, requireCommercialRole: true);

        var invitation = await db.Queryable<ErpInquirySupplier>()
            .FirstAsync(x => x.InquiryId == inquiryId && supplierIds.Contains(x.SupplierId))
            ?? throw new UserFriendlyException("未找到该询价对本企业的邀请记录。");

        if (invitation.ResponseStatus == "DECLINED")
            throw new UserFriendlyException("当前企业已拒绝该询价单，无法提交报价。");

        var inquiry = await db.Queryable<ErpInquiry>()
            .FirstAsync(x => x.Id == inquiryId && x.Status == "PUBLISHED")
            ?? throw new UserFriendlyException("询价单未处于有效发布状态。");

        var now = DateTime.UtcNow;
        if (inquiry.QuoteDeadlineAt.HasValue && inquiry.QuoteDeadlineAt.Value <= now)
            throw new UserFriendlyException("询价已超过报价截止时间。");

        if (await db.Queryable<ErpInquiryAwardCommand>().AnyAsync(x => x.InquiryId == inquiryId))
            throw new UserFriendlyException("询价单已开始定标，不能再提交新报价版本。");

        if (!await db.Queryable<ErpCurrency>().AnyAsync(x => x.Id == input.CurrencyId && x.Enabled))
            throw new UserFriendlyException("币种不存在或已停用。");

        if (input.ValidUntil.HasValue && input.ValidUntil.Value.Date < now.Date)
            throw new UserFriendlyException("报价有效期不能早于当前日期。");

        var inquiryItems = await db.Queryable<ErpInquiryItem>().Where(x => x.InquiryId == inquiryId).ToListAsync();
        var inquiryItemMap = inquiryItems.ToDictionary(x => x.Id);

        if (input.Items.Count != inquiryItems.Count)
            throw new UserFriendlyException("必须对全部询价明细行进行报价。");

        if (input.Items.Select(x => x.InquiryItemId).Distinct().Count() != input.Items.Count)
            throw new UserFriendlyException("报价明细行包含重复的询价项。");

        if (input.Items.Any(x => !inquiryItemMap.ContainsKey(x.InquiryItemId)))
            throw new UserFriendlyException("报价包含不属于该询价的明细项。");

        if (input.Items.Any(x => x.UnitPrice < 0))
            throw new UserFriendlyException("报价单价不能小于0。");

        await unitOfWork.BeginAsync();
        try
        {
            var existingDraft = await db.Queryable<ErpSupplierQuotation>()
                .FirstAsync(x => x.InquiryId == inquiryId && x.SupplierId == invitation.SupplierId && x.Status == "DRAFT");

            var validUntil = input.ValidUntil?.Date;
            Guid quoteId;
            string quoteNo;
            int versionNo;
            int revision;
            Guid? supersedesId;

            if (existingDraft != null)
            {
                if (input.ExpectedRevision != 0 && existingDraft.Revision != input.ExpectedRevision)
                    throw new UserFriendlyException("报价单已被其他人修改，请刷新后重试。");

                quoteId = existingDraft.Id;
                quoteNo = existingDraft.QuotationNo;
                versionNo = existingDraft.VersionNo;
                revision = existingDraft.Revision + 1;
                supersedesId = existingDraft.SupersedesId;

                var changed = await db.Updateable<ErpSupplierQuotation>()
                    .SetColumns(x => new ErpSupplierQuotation
                    {
                        CurrencyId = input.CurrencyId,
                        ValidUntil = validUntil,
                        Status = "SUBMITTED",
                        SubmittedAt = now,
                        SubmittedBy = userId,
                        Revision = revision,
                        UpdatedAt = now
                    })
                    .Where(x => x.Id == quoteId && x.Revision == existingDraft.Revision)
                    .ExecuteCommandAsync();
                if (changed == 0) throw new UserFriendlyException("报价单已被其他人修改，请刷新后重试。");

                await db.Deleteable<ErpSupplierQuotationItem>()
                    .Where(x => x.QuotationId == quoteId)
                    .ExecuteCommandAsync();
            }
            else
            {
                var previous = await db.Queryable<ErpSupplierQuotation>()
                    .Where(x => x.InquiryId == inquiryId && x.SupplierId == invitation.SupplierId)
                    .OrderBy(x => x.VersionNo, OrderByType.Desc)
                    .FirstAsync();

                quoteId = IdGenerator.New();
                quoteNo = $"QT{now:yyyyMMdd}{quoteId.ToString("N")[16..]}";
                versionNo = (previous?.VersionNo ?? 0) + 1;
                revision = 1;
                supersedesId = previous?.Id;

                await db.Insertable(new ErpSupplierQuotation
                {
                    Id = quoteId,
                    OrgId = inquiry.OrgId,
                    QuotationNo = quoteNo,
                    InquiryId = inquiryId,
                    SupplierId = invitation.SupplierId,
                    VersionNo = versionNo,
                    Source = "portal",
                    SupersedesId = supersedesId,
                    CurrencyId = input.CurrencyId,
                    ValidUntil = input.ValidUntil?.Date,
                    Status = "SUBMITTED",
                    Revision = 1,
                    SubmittedAt = now,
                    SubmittedBy = userId,
                    EnteredBy = userId,
                    CreatedAt = now,
                    UpdatedAt = now
                }).ExecuteCommandAsync();
            }

            var quoteItems = input.Items.Select(x =>
            {
                var taxRate = x.TaxRate > 1 ? x.TaxRate / 100m : x.TaxRate;
                if (taxRate is < 0 or > 1) throw new UserFriendlyException("税率必须在 0 到 100% 之间。");
                return new ErpSupplierQuotationItem
                {
                    Id = IdGenerator.New(),
                    QuotationId = quoteId,
                    InquiryItemId = x.InquiryItemId,
                    Quantity = inquiryItemMap[x.InquiryItemId].Quantity,
                    UnitPrice = x.UnitPrice,
                    TaxRate = taxRate,
                    DeliveryDate = x.DeliveryDate?.Date,
                    Remark = string.IsNullOrWhiteSpace(x.Remark) ? null : x.Remark.Trim()
                };
            }).ToList();

            await db.Insertable(quoteItems).ExecuteCommandAsync();

            // Mark previous submitted quotations for this supplier as SUPERSEDED (non-destructive history)
            await db.Updateable<ErpSupplierQuotation>()
                .SetColumns(x => new ErpSupplierQuotation { Status = "SUPERSEDED", UpdatedAt = now })
                .Where(x => x.OrgId == inquiry.OrgId && x.InquiryId == inquiryId &&
                    x.SupplierId == invitation.SupplierId && x.Id != quoteId && x.Status == "SUBMITTED")
                .ExecuteCommandAsync();

            // Update invitation response status to RESPONDED
            await db.Updateable<ErpInquirySupplier>()
                .SetColumns(x => new ErpInquirySupplier { ResponseStatus = "RESPONDED", RespondedAt = now, UpdatedAt = now })
                .Where(x => x.InquiryId == inquiryId && x.SupplierId == invitation.SupplierId)
                .ExecuteCommandAsync();

            await unitOfWork.CommitAsync();

            return new PartnerQuotationDto
            {
                QuotationId = quoteId,
                QuotationNo = quoteNo,
                InquiryId = inquiryId,
                SupplierId = invitation.SupplierId,
                VersionNo = versionNo,
                Status = "SUBMITTED",
                Revision = revision,
                CurrencyId = input.CurrencyId,
                ValidUntil = input.ValidUntil?.Date,
                SubmittedAt = now,
                Items = quoteItems.Select(qi =>
                {
                    var taxAmt = Math.Round(qi.Quantity * qi.UnitPrice * qi.TaxRate, 2, MidpointRounding.AwayFromZero);
                    var totalAmt = Math.Round(qi.Quantity * qi.UnitPrice + taxAmt, 2, MidpointRounding.AwayFromZero);
                    return new PartnerQuotationItemDto
                    {
                        Id = qi.Id,
                        InquiryItemId = qi.InquiryItemId,
                        Quantity = qi.Quantity,
                        UnitPrice = qi.UnitPrice,
                        TaxRate = qi.TaxRate,
                        TaxAmount = taxAmt,
                        TotalAmount = totalAmt,
                        DeliveryDate = qi.DeliveryDate,
                        Remark = qi.Remark
                    };
                }).ToList()
            };
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private async Task<(PartnerCompanyMember Member, List<string> Roles, List<Guid> SupplierIds)> ValidateAndGetSupplierScopeAsync(
        Guid userId,
        Guid companyId,
        bool requireCommercialRole = false)
    {
        var (member, roles) = await ValidateAndGetMemberWithRolesAsync(userId, companyId);
        if (requireCommercialRole && !member.IsOwner && !roles.Contains(PartnerRoles.Admin) && !roles.Contains(PartnerRoles.Commercial))
        {
            throw new UserFriendlyException("只有企业负责人、管理员或商务角色(commercial)可以填写报价或回复询价。");
        }

        var bindings = await db.Queryable<PartnerCompanyBinding>()
            .Where(x => x.CompanyId == companyId && x.BindingType == PartnerBindingTypes.Supplier && x.Status == "active")
            .ToListAsync();

        if (bindings.Count == 0)
        {
            throw new UserFriendlyException("当前企业未绑定任何有效供应商身份。");
        }

        var supplierIds = bindings.Select(b => b.BusinessId).Distinct().ToList();
        return (member, roles, supplierIds);
    }

    private static string ComputeHash(string input)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(input));
        return Convert.ToHexString(bytes).ToLowerInvariant();
    }
}
