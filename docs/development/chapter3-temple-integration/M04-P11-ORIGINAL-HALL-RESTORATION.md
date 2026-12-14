# M04 P11 Original Hall Restoration

PM-approved baseline: 99136e93d85b7f1c8c2a9915b775c0821057d782. Visual reference: R9 Patch 3 6bbb867488640d4b9cc06280c3fb4e48c9b2395e. A41 V4 new-art project cancelled; manifest remains null.

- Restored actual R9 540px proportional wall row, full A42 modules, original depth order and columns; removed M04 automatic reserve/fits/bay placement and extra high-walkway pillars. No new art.
- Fixed observed arch/relief overlaps at X2438 and east X7780/7975; measured framing adjustments at X1035, 5408, 5963, 7888. Explicit local extension supports/reliefs/arch behind the added guard route. No dynamic clipping, new mirrored vertical tiles or overlapping arch/relief bays.
- Nine fixed statue anchors, pedestal/source geometry, eye glow, current 8085px world, gameplay, save and all asset bytes untouched. Test validates real WebP sprite dimensions and no column overlap of the nine statue draws; R9 authored frame overlap remains intentional.
- QA: 165/165 complete local unit suite, four current P10 browser regression cases passed on P11 restoration before the final 3px decorative alignment, no page errors in final 12 camera captures or full-length controlled QA tour. Historical extended browser regression separately tracked; archive scripts may contain old assertions. Video is an actual canvas visual traversal with QA camera/position/mechanism states, not a claim of natural input completion; gameplay regression is tested separately. No 3-6/main merge or deploy.
