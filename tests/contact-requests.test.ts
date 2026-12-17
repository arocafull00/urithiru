import test from "node:test";
import assert from "node:assert/strict";
import { contactRequestsSchema, requestsQuery } from "../src/lib/contact-requests";

test("los filtros de solicitudes rechazan valores fuera de rango", () => {
  assert.deepEqual(requestsQuery(new URLSearchParams()), { status: "all", q: "", page: 1 });
  assert.deepEqual(requestsQuery(new URLSearchParams({ status: "pending", q: " Ana ", page: "2" })), { status: "pending", q: "Ana", page: 2 });
  assert.equal(requestsQuery(new URLSearchParams({ status: "spam" })), null);
  assert.equal(requestsQuery(new URLSearchParams({ page: "0" })), null);
  assert.equal(requestsQuery(new URLSearchParams({ page: "1.5" })), null);
  assert.equal(requestsQuery(new URLSearchParams({ q: "x".repeat(121) })), null);
});

test("la respuesta del porfolio se valida antes de mostrarla", () => {
  const request = {
    id: "0b6f1c1e-9a4e-4d7a-8f57-1d2e3f4a5b6c", name: "Ana", company: "", email: "ana@example.com", phone: "",
    message: "Hola, quiero automatizar las facturas.", source_path: "/", source_host: "adrianrocafulldev.es",
    status: "pending", created_at: "2026-12-17T09:30:00.000Z",
  };
  const report = { requests: [request], total: 1, page: 1, pages: 1, summary: { total: 1, pending: 1 } };
  assert.equal(contactRequestsSchema.parse(report).requests[0].name, "Ana");
  assert.throws(() => contactRequestsSchema.parse({ ...report, requests: [{ ...request, status: "spam" }] }));
});
