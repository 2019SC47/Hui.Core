import { createRouter, createWebHistory } from 'vue-router'
import ConsignmentView from '../views/consignment/ConsignmentView.vue'

export default createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/consignments' },
    { path: '/consignments', name: 'consignments', component: ConsignmentView }
  ]
})
