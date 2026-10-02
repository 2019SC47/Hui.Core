<template>
  <div class="page-container">
    <slot />
  </div>
</template>

<style scoped>
.page-container {
  width: min(1180px, calc(100% - 48px));
  margin: 0 auto;
  padding: 28px 0 56px;
}

@media (max-width: 720px) {
  .page-container {
    width: min(100% - 32px, 1180px);
    padding-top: 20px;
  }
}
</style>
