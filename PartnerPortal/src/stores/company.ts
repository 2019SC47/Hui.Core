import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { getMyCompaniesApi, getContextApi, type MyCompanyDto, type PartnerContextDto } from '@/api/partner'
import { setActiveCompanyId } from '@/api/http'

export const useCompanyStore = defineStore('company', () => {
  const companies = ref<MyCompanyDto[]>([])
  const currentCompanyId = ref<string | null>(localStorage.getItem('partner_company_id'))
  const context = ref<PartnerContextDto | null>(null)
  const loading = ref(false)

  // Initialize http activeCompanyId from stored value
  if (currentCompanyId.value) {
    setActiveCompanyId(currentCompanyId.value)
  }

  const currentCompany = computed(() => {
    return companies.value.find((c) => c.companyId === currentCompanyId.value) || null
  })

  const isOwner = computed(() => context.value?.isOwner ?? false)
  const isAdmin = computed(() => isOwner.value || (context.value?.roles.includes('admin') ?? false))
  const isCommercial = computed(() => isAdmin.value || (context.value?.roles.includes('commercial') ?? false))

  const allowedModules = computed(() => context.value?.allowedModules ?? ['workbench', 'company'])

  async function loadMyCompanies() {
    loading.value = true
    try {
      const list = await getMyCompaniesApi()
      companies.value = list

      if (list.length > 0) {
        // If current selection is invalid or null, select first company
        const exists = list.some((c) => c.companyId === currentCompanyId.value)
        if (!exists) {
          await selectCompany(list[0].companyId)
        } else if (currentCompanyId.value) {
          await refreshContext()
        }
      } else {
        currentCompanyId.value = null
        context.value = null
        setActiveCompanyId(null)
        localStorage.removeItem('partner_company_id')
      }
      return list
    } finally {
      loading.value = false
    }
  }

  async function selectCompany(companyId: string) {
    currentCompanyId.value = companyId
    setActiveCompanyId(companyId)
    localStorage.setItem('partner_company_id', companyId)
    await refreshContext()
  }

  async function refreshContext() {
    if (!currentCompanyId.value) {
      context.value = null
      return
    }
    try {
      context.value = await getContextApi()
    } catch (e) {
      context.value = null
    }
  }

  function clear() {
    companies.value = []
    currentCompanyId.value = null
    context.value = null
    setActiveCompanyId(null)
    localStorage.removeItem('partner_company_id')
  }

  return {
    companies,
    currentCompanyId,
    currentCompany,
    context,
    loading,
    isOwner,
    isAdmin,
    isCommercial,
    allowedModules,
    loadMyCompanies,
    selectCompany,
    refreshContext,
    clear
  }
})
