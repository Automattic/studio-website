<form class="remix-propose" data-api="<?php echo esc_attr( STUDIO_REMIX_API ); ?>" data-remix-propose>
<label>Title<input autocomplete="off" maxlength="200" name="title" required type="text"></label>
<label>Link to its Blueprint (.zip)<input inputmode="url" maxlength="500" name="blueprint_url" pattern="https://.+" placeholder="https://" required type="url"></label>
<label>Where to see it (optional)<input inputmode="url" maxlength="500" name="preview_url" pattern="https://.+" placeholder="https://" type="url"></label>
<div class="ctas"><button class="btn-lg solid" type="submit">Propose this site</button></div>
<p class="remix-status" role="status"></p>
</form>
