import { createRouter, createWebHistory } from 'vue-router'
import { getToken } from '../auth'
import AppShell from '../layouts/AppShell.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/login', component: () => import('../views/LoginView.vue'), meta: { public: true } },
    {
      path: '/',
      component: AppShell,
      children: [
        { path: '', redirect: '/locations' },
        { path: 'locations', component: () => import('../views/LocationListView.vue') },
        { path: 'putaway-tasks', component: () => import('../views/PutawayTaskListView.vue') }
      ]
    },
    { path: '/:pathMatch(.*)*', redirect: '/locations' }
  ]
})

router.beforeEach(to => {
  if (!to.meta.public && !getToken()) {
    return { path: '/login', query: { redirect: to.fullPath } }
  }
  return true
})

export default router
