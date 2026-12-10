import { describe, expect, it } from "vitest";
import {
  getMinimalChitchatInstruction,
  isMinimalConversationalMessage,
} from "@/lib/chat/intent";

describe("isMinimalConversationalMessage", () => {
  it("treats greetings and random short typing as minimal", () => {
    expect(isMinimalConversationalMessage("hi")).toBe(true);
    expect(isMinimalConversationalMessage("hello")).toBe(true);
    expect(isMinimalConversationalMessage("salam")).toBe(true);
    expect(isMinimalConversationalMessage("thanks")).toBe(true);
    expect(isMinimalConversationalMessage("ok")).toBe(true);
    expect(isMinimalConversationalMessage("test")).toBe(true);
    expect(isMinimalConversationalMessage("what")).toBe(true);
    expect(isMinimalConversationalMessage("hmm")).toBe(true);
    expect(isMinimalConversationalMessage("   ")).toBe(true);
  });

  it("does not treat calendar or UiTM questions as minimal", () => {
    expect(isMinimalConversationalMessage("MCP plugin")).toBe(false);
    expect(isMinimalConversationalMessage("MCP server")).toBe(false);
    expect(isMinimalConversationalMessage("bila cuti")).toBe(false);
    expect(isMinimalConversationalMessage("yuran")).toBe(false);
    expect(isMinimalConversationalMessage("when is exam")).toBe(false);
    expect(isMinimalConversationalMessage("explain registration")).toBe(false);
    expect(isMinimalConversationalMessage("list all holidays")).toBe(false);
  });
});

describe("getMinimalChitchatInstruction", () => {
  it("asks for a short greeting without calendar dumps", () => {
    const instruction = getMinimalChitchatInstruction();
    expect(instruction).toContain("CHITCHAT TURN");
    expect(instruction).toContain('as "Bila"');
    expect(instruction).toContain("Introduce yourself by name once");
    expect(instruction).toContain("1–2 short friendly sentences");
    expect(instruction).toContain("Do NOT list dates");
    expect(instruction).not.toContain("Bila UiTM Cuti?");
  });
});
