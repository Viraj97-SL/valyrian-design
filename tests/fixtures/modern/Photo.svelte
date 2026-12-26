<script>
  let { src, alt, width, height, id, lang } = $props();
</script>

<img {src} {alt} {width} {height} />
<label for={id}>Caption</label>
<input {id} bind:value={caption} on:input={() => { if (caption.length > 3) { save(); } }} />

<style>
  input { outline: none; }
  input:focus { box-shadow: 0 0 0 3px currentColor; }
</style>
