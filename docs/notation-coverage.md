# SysML 2.0 graphical notation coverage

The reference is [OMG SysML 2.0, Part 1, March 2026, formal/2026-03-02](https://www.omg.org/spec/SysML/2.0/Language/PDF).
Section 8.2.3 specifies the graphical notation. Section 2 defines tool conformance.

The library draws selected symbols and examines some of their visible properties.
A successful check applies only to the properties in the tables below.
The library alone cannot establish graphical notation conformance as specified in section 2.
That assessment also requires model operations, abstract syntax validation and textual notation support.

## Element boxes

Use `sysmlElement` to build an `ElementBoxSpec`. Supply the identifiers in SysML syntax, with quotes when necessary.
The builder accepts a name, a short name, aliases and an optional `abstract` or `variation` modifier.
For usages, it also accepts a type name, an inherited feature marker and a multiplicity.
It rejects empty identifiers and invalid numeric bounds. It does not parse identifier syntax or resolve names.

The table lists the supported headers by section of 8.2.3.
Each keyword has a definition form with the suffix `def` and a usage form without that suffix.
Definitions have square corners. The corners of usage boxes are round.
Use `reference: true` for a dashed usage frame where the table permits one.
The separate `ref` property identifies a navigation target.

| Section | Header keywords | Dashed usage frames |
| --- | --- | --- |
| 7–8 | attribute, enum | None |
| 9–11 | occurrence, event occurrence, item, part | occurrence, item, part |
| 12–15 | port, connection, interface, allocation | None |
| 16 | flow, succession flow | None |
| 17–19 | action, state, calc | action, state |
| 20–21 | constraint, requirement, concern | constraint, requirement |
| 23–25 | analysis, verification, use case | None |
| 26 | view, viewpoint | None |

`checkElement` compares the keyword, frame kind and reference flag.
It does not check compartment contents or the declaration text in an existing box.
A header alone does not implement all the graphical forms in its section.

## Binary relationships

Read each row from source to target. A named endpoint denotes a usage unless the row also permits a definition.
“Box” means any supported definition or usage. These limits describe the forms that the library can check.

| Section of 8.2.3 | Connector kind | Source → target | Symbol |
| --- | --- | --- | --- |
| 3 | `dependency` | Client box → supplier box | Dashed line with open arrow |
| 6 | `subclassification` | Definition → definition | Hollow triangle |
| 6 | `definedBy` | Usage → definition | Two dots and hollow triangle |
| 6 | `subsets` | Usage → usage | Hollow triangle |
| 6 | `references` | Usage → usage | Four dots and hollow triangle |
| 6 | `redefines` | Usage → usage | Bar and hollow triangle |
| 6 | `compositeOf`, `memberOf` | Owner box → usage | Filled or hollow diamond at the owner |
| 13 | `connect`, `binding` | Usage → usage | Plain line, with `=` for binding |
| 15 | `allocate` | Box → box | `«allocate»` |
| 17 | `perform` | Part or action, including definitions → action | `«perform»` |
| 18 | `exhibit` | Part or part definition → state | `«exhibit»` |
| 20 | `assume` | Requirement or requirement definition → constraint | `«assume»` |
| 20 | `assert` | Box → constraint | `«assert»` |
| 21 | `satisfy`, `require` | Box → requirement | `«satisfy»` or `«require»` |
| 24 | `verify` | Verification case → requirement | `«verify»` |
| 25 | `include` | Use case → use case | `«include»` |

An open arrow points to the target of each keyword relationship.
The renderer puts the keyword or equals sign in a movable gap in the line.
The specification illustrates captions above the line. The gap is a presentation choice for readability.

`checkRelationship` examines the two headers, the endpoint forms and any fixed caption.
The renderer uses the fixed caption even if the caller supplies a different label.
The check reports that conflict. The check cannot establish type compatibility, ownership, satisfaction or verification results.

## Behavior

The table gives the additional forms from sections 8.2.3.16 to 8.2.3.18.
All six connectors point to the target. The caption can move along the line.

| Section of 8.2.3 | Connector kind | Line and arrow | Example caption |
| --- | --- | --- | --- |
| 16 | `flow` | Solid, filled triangle | `«flow» MeterSample` |
| 16 | `successionFlow` | Dashed, filled triangle | `«succession flow» EnergyReading` |
| 17 | `succession` | Dashed, open arrow | `[safe]` or no caption |
| 17 | `elseBranch` | Dashed, open arrow from a decision | `else` |
| 18 | `stateSuccession` | Solid, open arrow | No caption |
| 18 | `transition` | Solid, open arrow | `PlugIn [safe] / startSession` |

A typed flow connects an output parameter to an input parameter. A bidirectional parameter can serve either role.
The builder accepts a payload type and an optional flow name.
The checker examines the parameter direction and the presence of a caption. It cannot resolve payload types.
 
The prototype uses the same direction marks for parameters and ports. It draws parameters outside the action box.

An action succession connects action usages or control symbols.
A state succession can also connect state usages.
A transition starts at a state usage or a decision.
 
For a state source, supply a trigger, an optional guard and an effect.
For a decision, supply only a guard. The checker examines the delimiters. It does not parse expressions.
The state builder puts the entry, do and exit actions in separate compartments.

The renderer supports start, done, terminate, decision, merge, fork and join symbols.
The control check permits partial views. It rejects incoming branches at start and outgoing branches at done or terminate.
It permits at most one incoming succession at a fork or decision and one outgoing succession at a join or merge.
See sections 8.3.17.7, 8.3.17.8, 8.3.17.11 and 8.3.17.13 for these upper bounds.
The check does not infer absent branches, test guard exclusivity or simulate the behavior.

## Limits and evidence

- Sections 2, 5 and 6 of 8.2.3 also cover general elements, packages and compartments.
  The renderer draws package folders and compartments. The checks do not validate their contents.
- The checks omit annotations, case objectives and metadata in sections 4, 22 and 27 of 8.2.3.
  Further gaps include nested parameters, loop actions, swimlanes, view frames and connections with more than two ends.
- The original `association`, `variation` and `timeslice` connectors remain available.
  These symbols and unknown headers return a null clause and an `unsupported` finding.
- Colors, status badges, line jumps and fold controls are presentation features.

Run `pnpm run check` in the source project.
The tests cover header forms, invalid endpoints, caption conflicts and the examples for all 25 checked relationships.
The Chromium tests compare the rendered control symbols, declarations and relationships at two scales.
The canvas test also checks the inspector and keyboard movement of a fixed caption.
