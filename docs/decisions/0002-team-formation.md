# Team matching and invitation decisions

Status is implemented for the local team workflow.

## Context and decision

A student who fits several roles can be the only suitable person for one of them. Two students who are individually available may share no time. Formation assigns the group together with Google OR-Tools CP-SAT. A role assignment is a yes-or-no decision. A second set of decisions represents two-hour UTC blocks that every selected person and current member can attend.

Required skills, minimum proficiency, required time blocks, total shared time, role and team capacity, unique membership and locks are constraints. Confirmed members and pending invitees stay in the schedule. Declined candidates are excluded for that project. Students can ask for a higher shared-time minimum for a search.

## Objective and limits

First maximize uncovered places filled. Among equally sized assignments, give three points per level in a required skill, eight per preferred skill whose minimum is met, seven for a stated interest matching the project domain, and two per shared block. The weight for filling a place is greater than the highest possible total of the other points. Portfolio links are optional and carry no score in this phase.

Candidate search filters eligible profiles in SQL. It takes up to 24 candidates per role and up to 96 overall, including suggested candidates the owner locks. The solver uses one worker and shares a 1.2-second time budget across a search and its alternatives. A deterministic ordering makes repeated small searches stable. When time runs out, results can vary. An optimal status applies to the selected candidate pool and the model. A partial result reports unmet roles, with the same skill and schedule constraints.

Individual ranking and greedy assignment are simpler to run. Either can spend the best candidate on the wrong role or create a team with no common working time. A language model would consume quota and make it harder to verify assignments against these rules. Revisit retrieval and solver limits after the benchmark is measured on larger synthetic pools.

## Approval and membership

An owner reviews an immutable server-stored proposal. The proposal expires after 30 minutes. The server checks ownership, current availability, proficiency, discoverability and capacity again before recording invitations. A repeated approval returns the original invitation records. A pending invitation reserves a place, so an owner can cancel it to make space available. Cancellation permits a new invitation later. Declining removes the person from later suggestions for the project.

All invitation writes for one project run under the same project lock in PostgreSQL and in a serialized write transaction in SQLite. PostgreSQL also protects profile reads used for write-time checks from concurrent edits during the transaction. Acceptance verifies the recipient, open role, capacity and current requirements against confirmed members. The membership and decision commit together. Filling the last defined role makes the project ready. Separate prepare and approve steps add a request and give users a chance to check the exact messages and recipients. The browser refreshes the active workspace and inbox every ten seconds or on focus. Revisit delivery when push and the notification outbox are added.
