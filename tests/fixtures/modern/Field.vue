<template>
  <label :for="fieldId">{{ title }}</label>
  <input :id="fieldId" v-model="value" @input="(e) => $emit('change', e)">
  <img :src="src" :alt="title" :width="w" :height="h">
  <img v-bind="picture">
  <input v-bind="$attrs">
</template>
