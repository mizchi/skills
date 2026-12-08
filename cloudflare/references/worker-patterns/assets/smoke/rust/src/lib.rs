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
    if path == "/api/private/counter" {
        return private_counter(request, &env).await;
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

async fn private_counter(request: Request, env: &Env) -> Result<Response> {
    let Some(owner) = request
        .headers()
        .get("X-Verified-User-Id")?
        .filter(|id| !id.is_empty())
    else {
        return Response::error("Unauthorized", 401);
    };
    let statement = match request.method() {
        Method::Get => {
            "SELECT COALESCE((SELECT value FROM private_counter WHERE owner_id = ?), 0) AS value"
        }
        Method::Post => {
            "INSERT INTO private_counter (owner_id, value) VALUES (?, 1)
                         ON CONFLICT(owner_id) DO UPDATE SET value = value + 1 RETURNING value"
        }
        _ => return Response::error("Method not allowed", 405),
    };
    let Some(value) = env
        .d1("DB")?
        .prepare(statement)
        .bind(&[owner.into()])?
        .first::<i32>(Some("value"))
        .await?
    else {
        return Response::error("Counter is missing", 500);
    };
    Response::from_json(&Counter { value })
}
