import { buildGraph } from "@pcp/engine";
import { describe, expect, it } from "vitest";
import { sampleDocument } from "../samplePack";
import { layoutProcessGraph } from "./layout";

describe("ELK layered chain layout", () => {
  it("orders wood→clamp→charcoal and harvest→grain→brew with hops/barrel upstream of brew", async () => {
    const laid = await layoutProcessGraph(buildGraph(sampleDocument()));
    const at = (id: string) => {
      const node = laid.nodes.find((n) => n.id === id);
      if (!node) throw new Error(`missing ${id}`);
      return node.position;
    };

    expect(at("stock:hops").x).toBeLessThan(at("process:brew-wheat-ale").x);
    expect(at("stock:barrel").x).toBeLessThan(at("process:brew-wheat-ale").x);
    expect(at("process:harvest-wheat").x).toBeLessThan(at("stock:wheat-grain").x);
    expect(at("stock:wheat-grain").x).toBeLessThan(at("process:brew-wheat-ale").x);
    expect(at("stock:wood").x).toBeLessThan(at("process:charcoal-earth-clamp").x);
    expect(at("process:charcoal-earth-clamp").x).toBeLessThan(
      at("stock:charcoal").x,
    );
    expect(at("process:mill-flour").x).toBeLessThan(at("stock:flour").x);
    expect(at("stock:flour").x).toBeLessThan(at("process:bake-bread").x);
  });
});
