use serde::Serialize;
use worker::{Context, Env, Method, Request, Response, Result, event};

#[derive(Serialize)]
struct Counter {
    value: i32,
}

#[event(fetch)]
async fn fetch(request: Request, env: Env, _ctx: Context) -> Result<Response> {
    let path = request.path();
    if path == "/api/state" {
        return env
            .durable_object("STATE")?
            .get_by_name("example")?
            .fetch_with_request(request)
            .await;
    }
    let statement = match (request.method(), path.as_str()) {
        (Method::Get, "/" | "/api/count") => "SELECT value FROM counter WHERE id = 1",
        (Method::Post, "/api/increment") => {
            "UPDATE counter SET value = value + 1 WHERE id = 1 RETURNING value"
        }
        _ => return Response::error("Not found", 404),
    };
    let Some(value) = env
        .d1("DB")?
        .prepare(statement)
        .first::<i32>(Some("value"))
        .await?
    else {
        return Response::error("Counter is missing", 500);
    };
    if path == "/" {
        Response::from_html(format!("<output>{value}</output>"))
    } else {
        Response::from_json(&Counter { value })
    }
}
