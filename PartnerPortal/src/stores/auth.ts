import { defineStore } from 'pinia'
import { ref } from 'vue'
import { loginApi, type LoginInput } from '@/api/auth'

import { useCompanyStore } from './company'

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(localStorage.getItem('partner_token'))
  const account = ref<string | null>(localStorage.getItem('partner_account'))
  const displayName = ref<string | null>(localStorage.getItem('partner_display_name'))

  async function login(input: LoginInput) {
    const res = await loginApi(input)
    token.value = res.token
    account.value = res.userName || input.account
    displayName.value = res.displayName || res.userName || input.account

    localStorage.setItem('partner_token', res.token)
    localStorage.setItem('partner_account', account.value)
    localStorage.setItem('partner_display_name', displayName.value)
    return res
  }

  function logout() {
    token.value = null
    account.value = null
    displayName.value = null
    localStorage.removeItem('partner_token')
    localStorage.removeItem('partner_account')
    localStorage.removeItem('partner_display_name')
    localStorage.removeItem('partner_company_id')
    useCompanyStore().clear()
  }

  return {
    token,
    account,
    displayName,
    login,
    logout
  }
})
