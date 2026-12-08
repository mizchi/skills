///|
#export_name("fetchCounter")
pub fn fetch_counter(
  req : @http.Request,
  env : @cloudflare.CloudflareEnv,
) -> @js_async.Promise[@http.Response] {
  @js_async.Promise::from_async(async fn() {
    let path = @url.URL(req.url).pathname
    if path == "/api/state" {
      return match env.get_durable_object_namespace("STATE") {
        Some(objects) =>
          objects.get_by_name("example").fetch(req.as_any()).cast()
        None => @http.Response::text_("STATE binding is missing", 500)
      }
    }
    let statement = match (req.method_(), path) {
      ("GET", "/") | ("GET", "/api/count") =>
        "SELECT value FROM counter WHERE id = 1"
      ("POST", "/api/increment") =>
        "UPDATE counter SET value = value + 1 WHERE id = 1 RETURNING value"
      _ => return @http.Response::text_("Not found", 404)
    }
    let db : @cloudflare.D1Database = match env.get("DB") {
      Some(binding) => binding.cast()
      None => return @http.Response::text_("DB binding is missing", 500)
    }
    match db.prepare(statement).first_col("value") {
      Some(value) => {
        let count = @core.json_stringify(value)
        if path == "/" {
          @http.Response::html("<output>\{count}</output>", 200)
        } else {
          @http.Response::json_(@core.json_parse("{\"value\":\{count}}"))
        }
      }
      None => @http.Response::text_("Counter is missing", 500)
    }
  })
}
