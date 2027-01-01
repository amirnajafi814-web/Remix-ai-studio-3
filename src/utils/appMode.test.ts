import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildModeUrl, getModeBadgeMeta, resolveAppRuntimeMode } from "./appMode.ts";

describe("appMode", () => {
  it("defaults to online and detects offline emergency backup params", () => {
    assert.equal(resolveAppRuntimeMode(""), "online");
    assert.equal(resolveAppRuntimeMode("?autostart=1"), "online");
    assert.equal(resolveAppRuntimeMode("?mode=online"), "online");
    assert.equal(resolveAppRuntimeMode("?mode=offline"), "offline");
    assert.equal(resolveAppRuntimeMode("?offline=1"), "offline");
    assert.equal(resolveAppRuntimeMode("?offline=true"), "offline");
  });

  it("builds clean shareable URLs for online and offline backup modes", () => {
    assert.equal(
      buildModeUrl("https://app.example.com/?offline=1&foo=bar", "online"),
      "https://app.example.com/?foo=bar"
    );
    assert.equal(
      buildModeUrl("https://app.example.com/", "offline"),
      "https://app.example.com/?mode=offline"
    );
    assert.equal(
      buildModeUrl("https://app.example.com/?mode=offline", "online"),
      "https://app.example.com/"
    );
  });

  it("returns localized badge metadata for both modes", () => {
    assert.ok(getModeBadgeMeta("offline").shortLabel.includes("آفلاین"));
    assert.ok(getModeBadgeMeta("online").shortLabel.includes("آنلاین"));
  });
});
