import { createRouter, createWebHistory } from 'vue-router'

export default createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      redirect: '/me'
    },
    {
      path: '/me',
      name: 'MyProfile',
      component: () => import('../views/MyProfile.vue'),
      meta: { title: '我的档案' }
    },
    {
      path: '/employees',
      name: 'EmployeeList',
      component: () => import('../views/EmployeeList.vue'),
      meta: { title: '员工档案' }
    }
  ]
})
