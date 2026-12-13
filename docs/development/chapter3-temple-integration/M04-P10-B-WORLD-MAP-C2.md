# M04 P10-B — ART-MAP-C2 V1

Source: ART-MAP-C2-V1-complete.zip, PASS_LOCK. Approved PNG and coordinate JSON are preserved byte-for-byte. The comparison and composition previews are review-only. Original manifest is preserved as continent2-manifest.json; its package-local nodes.json is installed as continent2-nodes.json.

- Shared WORLD_MAP/H2 renderer, CSS scaling, routes, node status, fog, flying-house asset and anchor. Shared 1500 ms transit; existing first-continent overseas transition and 3-4 portal remain unchanged.
- Existing c2Flow stage clear records drive the map; no new save format. 3-6 is always locked, no combat entry. Existing home departure checks remain authoritative. Free practice remains the existing first-continent mode; C2 routes use native C2 entry gates instead of the generic practice loader.
- QA: 145 existing/P10-A tests plus six map tests (151 PASS, no TODO); new tests execute the actual map functions in isolated VM with mocked DOM and clock, not a human playthrough. Main and entry JS syntax checked. Producer visual/physical-device acceptance pending.
- Manual acceptance: open the world map in 小V之家 on C1 then C2; confirm original image, 6 nodes, fog, flight-home anchor; depart after cleared 3-1/3-2/3-3, check 1500 ms and skip; 3-4 -> 3-5 home departure follows dog gate; direct cave portal unchanged; 3-5 retry/clear shows correct position and 3-6 remains locked.
- A41 V4 is independent; no background asset integrated.
