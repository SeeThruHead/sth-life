# Engineering philosophy

Recorded 2026-10-22. This is the current architectural direction, open to revision as experience changes. It describes the intended framework and enforcement model, not a claim that all of it is implemented today.

## Build a domain-specific pit of success

A feature request should specify behaviour, not repeat instructions about architecture. The repository should supply the intended implementation path through types, framework capabilities, generators, lint, tests, and protected boundaries.

Functional programming and Effect are the foundation of this approach. Effect provides a cohesive vocabulary for errors, resources, concurrency, dependency injection, schemas, data transformation, and communication. That removes the need to assemble unrelated conventions for every concern. Its flexibility is useful, but leaves more choices than a feature implementation should need.

The answer is to build a deliberately restrictive framework from Effect for this suite's actual domain, then build its applications on that framework. The framework should encode the decisions already made with the maintainer, leaving feature authors to implement domain behaviour.

This is not a project to recreate Next.js in Effect. In Shane's current view, a domain-agnostic web framework can constrain delivery mechanics while leaving the important engineering decisions unresolved. Effect supplies broader cohesive primitives; our framework adds the specific constraints and capabilities the product needs.

## Same engineering approach, separate frameworks

sth-life and sth-retro are separate products for different users, goals, and use cases. Each owns its own specialized framework, generators, lint rules, and implementation conventions. Do not create a shared cross-repository engineering framework or generalize either framework merely to accommodate the other suite.

Both use familiar principles: Effect, effect/sql, repositories and services, pure domain logic, explicit orchestration, schema-defined RPC contracts, and strict module boundaries. Both use the same kinds of engineering tools. Similarity of approach does not require a shared framework package, synchronized framework releases, or identical domain abstractions.

Shared infrastructure within a suite may express that suite's concepts while respecting application ownership. It must not reach into an application's private tables or become a place for arbitrary cross-application business logic.

## Framework work and feature work

Framework work is deliberate collaboration with the maintainer. Establish representative real features, inspect the resulting code and behaviour, refine the abstractions, and encode the decisions in a narrowly scoped framework.

Feature work uses those established capabilities. Feature agents should not redesign transactions, resource lifetimes, authentication, transport wiring, error conventions, or tracing for each task. Those repeated decisions belong to the framework and its approved extension points.

Once boundaries are established, feature agents are not permitted to edit framework implementation, generators, enforcement rules, or protected build configuration. Framework changes use a separate workflow with explicit review. These are roles and permission boundaries, not a requirement to run multiple agents for every task.

Instructions alone do not enforce this distinction. Use restricted write scopes and independently protected CI/review rules where available. A feature agent must not be able to weaken the checks that evaluate its own change. Exact enforcement mechanisms remain to be implemented.

## Generators and narrow extension points

A suite-specific generator creates the approved feature structure: action contracts, implementation slots, registrations, and relevant test setup. Feature authors fill in domain behaviour rather than repeatedly reading and copying example implementations.

Move recurring mechanics into the framework before generating them. Generators should produce little code; a large copied template creates another source of drift. Derive registration and transport surfaces from contracts where possible. Generated placeholders must not count as completed feature behaviour.

Protect the seams that matter through types, structural lint, and architecture tests. Do not require textual identity with a template when an equivalent implementation respects the contract. A framework upgrade must have a deliberate way to update generated consumers and their contracts.

## Constraints must create a useful implementation path

A restriction is successful when it expresses a real invariant and makes the intended implementation straightforward. It is unsuccessful when it forces unnecessary wrappers, duplicate models, dependency-injection mazes, or abstractions that exist only to appease a linter.

If a feature does not fit, the feature agent identifies the missing capability and supplies a concrete use case to the framework workflow. It does not bypass enforcement, add blanket suppressions, or contort the design until a check passes. Framework review may change either the abstraction or the restriction.

Types and lint establish structural guarantees. Tests still establish domain correctness. Narrow freedom should reduce repetitive review and supervision, not create a claim that generated code cannot have bugs.

## Engineering toolchain

Use Bun workspaces with declared package dependencies, Moon tasks, Dagger CI, Oxlint, Oxfmt, strict TypeScript, Effect diagnostics, and repository hooks. Use effect/sql behind repositories, services for injected capabilities, and Effect RPC for owned process and application contracts. Drizzle is not the selected persistence foundation.

Use the current compatible stable Effect release when implementation starts, with exact compatible dependency pins. Follow the dotfiles Effect guidance and the matching upstream Effect LLMS.md, runnable examples, and source. Installed-version documentation takes precedence over an unrelated checkout. Modernization must address architecture and behaviour, not just rename imports.

Effect's @effect/tsgo package provides compiler diagnostics and type-aware Oxlint integration. Use upstream rules where available and suite-specific rules for our own boundaries. Review the supplied strict and category presets against our conventions rather than enabling unrelated maintainer rules indiscriminately. Avoid duplicate diagnostics from multiple reporting paths.

Run Oxlint and the typecheck through the @effect/tsgo wrapper (`effect-tsgo --tsrs-lint oxlint`, `effect-tsgo tsrs`) rather than patching installed binaries, so installs that skip lifecycle scripts still lint with the Effect rules. Validate the supported Oxlint version and compare the shipped tsrs against tsc whenever @effect/tsgo changes. Include a negative fixture proving an Effect-specific violation fails the required check, so bypassing the wrapper cannot silently disable enforcement.

All checks run through package scripts or Moon tasks. Dagger runs the same checks. Keep separate test tasks for pure logic, services/persistence, UI, and end-to-end behaviour where applicable. Test house rules with positive and negative fixtures. Test behaviour, not merely scaffolding shape or mock call counts.

## Modular monolith and deployment

The suite is a modular monolith: one image, one container and one process, in which a platform runner runs the enabled applications, each on its own subdomain and port. [Suite architecture](architecture.md) describes the runner, the input and output the platform provides, the event bus, and when applications use events or RPC.

Running applications in one process does not authorize private implementation imports or direct access to another application's tables. The platform opens each application's database but never queries it. Disabled applications must not make unrelated applications unusable; integration features report missing dependencies clearly. Traefik and Cloudflare are deployment concerns, not feature-code concerns.

Per-application validation stays independently cached and scheduled while the suite ships as one image.

## References for implementation

- Dotfiles: ~/.agents/rules/effect.md and ~/.agents/rules/greenfield-personal.md.
- Effect: installed-version guidance and ~/code/reference/effect/LLMS.md with matching source.
- Effect diagnostics: https://github.com/Effect-TS/tsgo/blob/main/docs/README.md and the installed @effect/tsgo documentation/presets.

## sth-life specialization

sth-life organizes a person's life through habits, budgeting, meals, projects, and their integration. LiveStore and PWA support are core shared architecture intended for every life application, not incidental add-ons. The suite's framework should make local-first data, offline interaction, synchronization, and consistent application actions easy to implement correctly.

Preserve existing distinctions between local-first domain data and server-owned infrastructure state such as sessions and authentication. Specialized support does not require every table to become a LiveStore event.

The current framework already supplies action contracts, handlers, authentication, persistence, outbox, observability, and sync infrastructure. The next step is to identify remaining repeated feature mechanics and establish generators and enforceable authoring boundaries through representative features.

Use habits' and wish-farm's running implementations, budget's architecture plan, and MealOps' planned port as reference cases. Where older documents or source disagree, inspect the current implementation and record the intended transition. Do not copy obsolete design choices merely for consistency.
