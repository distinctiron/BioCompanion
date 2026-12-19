---
name: codebase-design
description: Shared vocabulary and principles for designing deep modules, placing seams, designing interfaces, improving testability, and making codebases easier for humans and AI agents to understand and change.
---

# Codebase Design

Prefer deep modules: substantial coherent behaviour accessible through a small, understandable interface, at a deliberately chosen seam. Aim for leverage for callers and tests, and locality for maintainers. Use the vocabulary below consistently when designing or restructuring code.

## Glossary

**Module:** Anything with an interface and an implementation. A module may be a function, class, package, or tier-spanning slice. Modules may contain other modules. The term is scale-agnostic. Avoid substituting “unit,” “component,” or “service.”

**Interface:** What a module exposes and everything a caller must know to use it correctly. This includes entry points, inputs, outputs, invariants, preconditions, ordering constraints, error modes, side effects, required configuration, and relevant performance characteristics. An interface is not merely a type declaration, method signature, or set of public methods. An undocumented obligation is still part of the interface.

**Implementation:** How a module provides its behaviour internally. It may contain several smaller modules, private functions, dependencies, and internal seams.

**Seam (Michael Feathers):** A location where behaviour can be altered without editing the code at that location. In module design, it is where an interface lives and where modules fit together. The interface describes the terms of the interaction; the seam describes where that interaction takes place and provides a point of substitution. A call site is not necessarily an effective substitution seam: consider how the dependency is actually selected.

**Adapter:** A concrete thing that satisfies an interface at a seam. The term describes a role — the piece that fits into that slot — rather than its internal structure. An adapter need not wrap or translate another interface. A PostgreSQL repository and an in-memory repository can both be adapters at the same seam. Each can itself be a module with its own interface and implementation. Use “adapter” when discussing the role at a seam; use “implementation” when discussing how behaviour is realized.

**Depth:** The leverage a module provides at its interface: how much behaviour callers or tests can exercise relative to how much they must understand. A deep module exposes substantial useful behaviour through a relatively simple interface. A shallow module exposes complexity comparable to the behaviour it provides.

**Leverage:** The benefit callers and tests obtain from depth. They can exercise more capability with less knowledge and coordination. One implementation can serve many callers and tests.

**Locality:** The benefit maintainers obtain when related knowledge, decisions, changes, bugs, and verification are concentrated rather than distributed across callers. A rule can be changed in one place rather than independently in several places.

## How the concepts fit together

- A module has an interface and an implementation. Treat its interface as the complete surface presented to its callers and tests, even when that surface has multiple entry points.
- The interface describes what callers must know; the seam is the location at which that interface lives.
- An adapter satisfies the interface at a seam. Different adapters can occupy the same slot if they preserve the relevant interface contract.
- Depth is a property of the module relative to its interface, not a measure of implementation size.
- Depth provides leverage; coherent encapsulation helps provide locality.

Interface design and seam placement are separate decisions: first decide where responsibilities should meet, then decide what knowledge and obligations should cross that seam. Different interfaces can be designed at the same seam. Moving a seam can change which responsibilities and coordination are hidden from callers.

### Example: order processing

In a shallow arrangement, a checkout module directly coordinates validation, pricing, payment, and persistence:

```typescript
validate(order);
const price = calculatePrice(order);
charge(order.customerId, price);
save(order);
```

- Modules: checkout, validation, pricing, payment, and persistence.
- Interfaces: each underlying module exposes an entry point and the full knowledge needed to use it correctly. Checkout must also understand how to coordinate them.
- Seam placement: the interactions between checkout and each underlying module are candidate seams. They are effective substitution seams only where behaviour can actually be varied without editing the consuming interaction.

A deeper arrangement moves coordination into an order-processing module:

```typescript
const result = orderProcessor.process(order);
```

- Modules: checkout and order processing; validation, pricing, payment, and persistence may remain internal modules.
- Interface: the operation above plus the input requirements, outcomes, failure modes, and guarantees of order processing (for example, duplicate-order handling and payment failure semantics).
- External seam: where checkout interacts with order processing. The internal interactions are no longer part of checkout's required knowledge.
- Internal seam: for example, where order processing obtains payment behaviour through a payment interface.
- Adapters: a Stripe payment adapter and a test payment adapter can satisfy that payment interface at the same internal seam.

The payment interface is not the Stripe adapter. The seam is not the TypeScript declaration or dependency injection mechanism itself. The interface is the contract, the seam is the location, the adapter is the concrete piece that fits there. Dependency injection is one way to enable substitution.

## Prefer deep modules over shallow modules

```
    Caller                         Caller
       |                              |
  Small interface               Complex interface
  ---------------- seam         -------------------- seam
  |              |              | Thin behaviour   |
  | Rich coherent|              --------------------
  | behaviour    |
  |              |
  ----------------
      Deep                           Shallow
```

Depth is not size, method count, or a ratio of lines of code. The diagram represents knowledge and capability, not physical dimensions.

A single entry point can still be shallow if callers must understand hidden ordering requirements, manage internal state, coordinate dependencies, or perform complicated recovery. Conversely, several entry points can form a deep interface if each provides meaningful leverage and their combined usage is straightforward.

Prefer deep modules, not large modules for their own sake. A deep module may be internally decomposed into small, coherent modules with their own interfaces. Keep internal decomposition private unless callers genuinely need it. Do not combine unrelated responsibilities simply to reduce the number of public methods.

When designing an interface, ask:

- Can callers accomplish their goals with fewer operations or simpler inputs?
- Can ordering, coordination, invariants, and recovery be handled inside the module?
- Can callers avoid learning internal data structures or implementation details?
- Does the interface retain the meaningful choices and outcomes callers actually need?
- Does the proposed seam group coherent behaviour and concentrate related changes?

## Design principles

### The deletion test

Imagine deleting a module while preserving required behaviour. If complexity disappears, the module may have been unnecessary indirection. If its responsibilities must be reimplemented elsewhere, especially across multiple callers, it was providing leverage or locality. A forwarding module can still earn its keep through meaningful isolation, policy, or substitution; evaluate its actual role rather than its line count.

### Seam discipline

One adapter indicates a hypothetical substitution seam; two adapters demonstrate a concrete need for variation. Do not introduce a separate port or abstraction solely for a hypothetical future implementation. Production and test adapters count as two when both are genuinely useful and satisfy the contract.

A module can have internal seams for its own dependencies and tests, and an external seam for callers. Do not expose internal seams to callers just to make testing convenient. Dependency injection can happen internally or at composition time.

### The interface is the test surface

Prefer tests that exercise the same interface as callers and assert observable behaviour. A test should remain valid when internal implementation changes without changing the interface's behaviour. If tests need to inspect private state or assert internal call sequences that are not part of the contract, reconsider the test or module design.

Deepening does not remove the need to test rich behaviour. A single entry point may warrant many tests. For example, `process(order)` may need tests for successful processing, invalid input, discounts, tax, payment rejection, duplicate orders, and recovery guarantees where those behaviours are part of its contract.

Distinguish:

- **Interface surface:** the entry points and knowledge required to use them.
- **Behavioural test coverage:** the scenarios, outcomes, invariants, and failure modes that must be verified.

A smaller interface can simplify test setup, eliminate redundant tests of internal coordination, and reduce coupling to implementation details. It does not necessarily reduce the number of behavioural scenarios that require verification. Rich behaviour behind one entry point can and often should have many associated tests.

Keep dedicated tests for complex internal algorithms or meaningful internal seams where they add verification value. Do not retain redundant tests solely because an internal function exists. When deepening, replace obsolete implementation-coupled tests with adequate behavioural tests before removing them.

## Designing for testability

Accept dependencies rather than hard-coding their construction where meaningful substitution is needed:

```typescript
function processOrder(order, paymentGateway) {
    // Business behaviour uses the supplied payment dependency.
}
```

This is an illustrative internal seam, not a requirement to expose payment dependencies through the public order-processing interface.

Prefer returning results rather than introducing unnecessary side effects, particularly for pure calculations:

```typescript
function calculateDiscount(cart): Discount {}
```

Where side effects are essential, such as payments and persistence, make their observable outcomes and guarantees part of the interface and test them appropriately.

Keep the interface understandable. Fewer entry points and simpler parameters can reduce coordination and setup burden, but do not sacrifice meaningful behaviour, error semantics, or necessary caller control merely to reduce method count.

## Rejected framings

- **Depth as a ratio of implementation lines to interface lines:** rewards padding rather than leverage.
- **Depth as module size:** a deep module can contain small internal modules; a large module can be shallow.
- **Interface as the TypeScript `interface` keyword or public methods:** ignores the knowledge and obligations required for correct use.
- **Seam as synonymous with interface or dependency injection:** the interface describes the interaction; the seam is its location and point of substitution; dependency injection is one possible mechanism.
- **Adapter as necessarily a wrapper or translator:** adapter describes the role a concrete thing plays at a seam.
- **Small interface as few tests:** confuses interface complexity with behavioural complexity.
- **Boundary:** overloaded with DDD's bounded context; prefer seam or interface where those concepts are intended.

## Going deeper

- For dependency categories, seam discipline, and replacing redundant tests when deepening a cluster, see the original [DEEPENING.md](https://github.com/mattpocock/skills/blob/main/skills/engineering/codebase-design/DEEPENING.md). Interpret its testing guidance using the distinction between interface surface and behavioural coverage above.
- For exploring alternative interfaces using parallel independent designs, see the original [DESIGN-IT-TWICE.md](https://github.com/mattpocock/skills/blob/main/skills/engineering/codebase-design/DESIGN-IT-TWICE.md).

## Provenance

Adapted from Matt Pocock's [codebase-design skill](https://github.com/mattpocock/skills/blob/main/skills/engineering/codebase-design/SKILL.md). This revision preserves its core vocabulary and preference for deep modules while expanding explanations and qualifying the relationship between interface size and test coverage. It is an adaptation, not an official upstream revision.
