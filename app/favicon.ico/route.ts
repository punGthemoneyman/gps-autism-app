export function GET(request: Request) {
  return Response.redirect(new URL("/gps-autism-logo.png", request.url), 302);
}
