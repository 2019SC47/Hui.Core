<template>
  <div class="page-container">
    <slot />
  </div>
</template>

<style scoped>
.page-container {
  width: min(1100px, calc(100% - 48px));
  margin: 0 auto;
  padding: 76px 0 48px;
}
</style>
