-- A starter bank for Civil Engineer (Level 7), so the arena is playable on day one.
--
-- Deliberately confined to settled engineering fundamentals — mechanics, materials, hydraulics,
-- surveying, project management — where the answer is not a matter of interpretation. Nothing
-- here quotes a Nepali act, a rate, or a commission rule, because those change and getting one
-- subtly wrong in a preparation tool is worse than not covering it at all. Questions about
-- current regulation belong to an admin with the gazette in front of them.
--
-- `source` says 'AceLoksewa practice' rather than naming a past paper, because that is what
-- these are. A candidate should know which questions came from a real exam and which did not.
--
-- Starting ratings are a rough first guess only. They stop being a guess after a few dozen
-- answers, which is the entire point of rating questions from real attempts.

insert into public.exam_categories (name, slug)
select 'Civil Engineer (Level 7)', 'civil-engineer-level-7'
where not exists (select 1 from public.exam_categories where slug = 'civil-engineer-level-7');

insert into public.quiz_questions
  (exam_category_id, stem, options, correct_index, explanation, hint, source, rating, status, created_by)
select
  c.id, v.stem, v.options, v.correct_index, v.explanation, v.hint,
  'AceLoksewa practice', v.rating, 'published', a.id
from public.exam_categories c
cross join (
  select id from public.profiles where role = 'admin' order by created_at limit 1
) a
cross join (values
  ('The slump test on fresh concrete measures which property?',
   array['Workability','Compressive strength','Durability','Permeability'], 0,
   'The slump test measures the consistency and workability of fresh concrete — how easily it flows and can be compacted. Strength is measured on hardened cubes or cylinders at 28 days.',
   'It is done before the concrete sets, not after.', 1000.0),

  ('What is the characteristic compressive strength of M20 concrete at 28 days?',
   array['15 N/mm²','20 N/mm²','25 N/mm²','200 N/mm²'], 1,
   'In the M-grade designation, the number is the characteristic compressive strength in N/mm² of a 150 mm cube at 28 days. M20 means 20 N/mm².',
   'The number in the grade is the answer, in N/mm².', 950.0),

  ('For a simply supported beam of span L carrying a uniformly distributed load w per unit length, the maximum bending moment is:',
   array['wL²/4','wL²/8','wL²/12','wL²/2'], 1,
   'Maximum bending moment occurs at midspan and equals wL²/8. Compare a central point load W, which gives WL/4.',
   'It occurs at midspan, and the denominator is a power of two.', 1100.0),

  ('A cantilever of length L carries a point load W at its free end. The maximum bending moment is:',
   array['WL','WL/2','WL/4','WL²/2'], 0,
   'The maximum moment is at the fixed support and equals force times distance, WL. WL²/2 is the moment for a uniformly distributed load on a cantilever.',
   'Moment is force times lever arm, taken at the support.', 1000.0),

  ('Per IS 456, the modulus of elasticity of concrete Ec (N/mm²) is taken as:',
   array['5000√fck','700√fck','5700√fck','1000 fck'], 0,
   'IS 456:2000 gives Ec = 5000√fck N/mm². Older codes used 5700√fck, which is why that value still appears in some references.',
   'The coefficient is a round number, and fck is under a square root.', 1350.0),

  ('The maximum deflection of a simply supported beam of span L under a uniformly distributed load w is:',
   array['wL⁴/384EI','5wL⁴/384EI','wL³/48EI','5wL³/384EI'], 1,
   'Maximum deflection at midspan is 5wL⁴/384EI. For a central point load it is WL³/48EI — note deflection goes as L⁴ for distributed load and L³ for a point load.',
   'There is a 5 in the numerator, and the span is raised to the fourth power.', 1400.0),

  ('The standard Proctor test determines:',
   array['Shear strength of soil','Optimum moisture content and maximum dry density','Permeability of soil','Bearing capacity of soil'], 1,
   'The Proctor compaction test establishes the relationship between moisture content and dry density, giving the optimum moisture content at which maximum dry density is achieved.',
   'It is a compaction test, so it is about density and water.', 1050.0),

  ('Darcy''s law for flow through soil states that the discharge velocity v equals:',
   array['ki','k/i','ki²','k²i'], 0,
   'Darcy''s law is v = ki, where k is the coefficient of permeability and i is the hydraulic gradient. It holds for laminar flow, which covers most seepage in soils.',
   'It is a simple direct proportionality.', 1150.0),

  ('Flow in a circular pipe is generally taken as laminar when the Reynolds number is:',
   array['Less than 2000','Between 2000 and 4000','Greater than 4000','Greater than 10000'], 0,
   'Below about 2000 flow is laminar; above roughly 4000 it is turbulent, with a transitional range in between.',
   'The threshold is a round number in the low thousands.', 1100.0),

  ('In Manning''s formula, a higher value of n indicates:',
   array['A smoother channel','A rougher channel','A steeper channel','A wider channel'], 1,
   'Manning''s n is a roughness coefficient. A larger n means a rougher boundary and, for the same slope and hydraulic radius, a lower velocity.',
   'n appears in the denominator of the velocity formula.', 1050.0),

  ('The difference between the fore bearing and back bearing of a survey line is:',
   array['90°','180°','270°','360°'], 1,
   'Fore and back bearings of the same line differ by exactly 180°. A departure from that difference indicates local attraction or an observational error.',
   'The two observations look along the same line in opposite directions.', 950.0),

  ('On a contour map, contour lines that are closely spaced indicate:',
   array['A steep slope','A gentle slope','Flat ground','A depression'], 0,
   'Close spacing means a large change in elevation over a short horizontal distance — a steep slope. Widely spaced contours indicate gentle ground.',
   'Think about how much height is packed into the horizontal distance.', 900.0),

  ('The California Bearing Ratio (CBR) test is used primarily for:',
   array['Design of flexible pavements','Design of steel structures','Concrete mix design','Water treatment design'], 0,
   'The CBR value expresses subgrade strength and is the basis of flexible pavement thickness design.',
   'It concerns roads, and specifically what lies under them.', 1050.0),

  ('The Los Angeles abrasion test assesses which property of coarse aggregate?',
   array['Hardness and resistance to wear','Water absorption','Specific gravity','Shape and texture'], 0,
   'The test tumbles aggregate with steel balls and measures the percentage worn away, indicating hardness and resistance to abrasion.',
   'The name of the test describes the mechanism.', 1100.0),

  ('The Marshall stability test is used in the design of:',
   array['Bituminous mixes','Concrete mixes','Soil embankments','Steel connections'], 0,
   'Marshall stability and flow values are the basis of bituminous mix design, fixing the optimum binder content.',
   'It belongs to flexible pavement construction.', 1150.0),

  ('In network analysis, the critical path is:',
   array['The longest path through the network','The shortest path through the network','The path with the most activities','The path with the highest cost'], 0,
   'The critical path is the longest duration path from start to finish and therefore determines the project duration. Its activities have zero float.',
   'It is what sets the project duration, so delaying it delays everything.', 1050.0),

  ('An activity on the critical path has a total float of:',
   array['Zero','One day','Equal to its duration','Undefined'], 0,
   'By definition critical activities have zero total float — any delay to them delays the project end date.',
   'There is no slack to spare on the path that governs the finish.', 1150.0),

  ('Permanent hardness in water is caused mainly by:',
   array['Chlorides and sulphates of calcium and magnesium','Bicarbonates of calcium and magnesium','Sodium chloride','Dissolved oxygen'], 0,
   'Permanent (non-carbonate) hardness is due to chlorides and sulphates of calcium and magnesium and is not removed by boiling. Temporary hardness comes from bicarbonates and is.',
   'The kind that boiling cannot remove.', 1250.0),

  ('The standard BOD test is conducted at:',
   array['20°C for 5 days','25°C for 3 days','20°C for 3 days','37°C for 5 days'], 0,
   'BOD₅ is measured by incubating the sample at 20°C for 5 days and measuring the oxygen consumed — a standard index of biodegradable organic load.',
   'The subscript in BOD₅ gives one half of the answer.', 1200.0),

  ('Alum is added during water treatment primarily to achieve:',
   array['Coagulation','Disinfection','Softening','Aeration'], 0,
   'Alum is a coagulant: it destabilises colloidal particles so they form flocs that can be settled and filtered out. Disinfection is a separate, later step.',
   'It is dosed before sedimentation, not after filtration.', 1100.0),

  ('For Fe500 reinforcing steel, the characteristic yield strength is:',
   array['250 N/mm²','415 N/mm²','500 N/mm²','550 N/mm²'], 2,
   'The number in the designation is the characteristic yield strength in N/mm². Fe500 therefore yields at 500 N/mm².',
   'As with concrete grades, the number is the value.', 900.0),

  ('Poisson''s ratio for concrete is usually taken as approximately:',
   array['0.1','0.2','0.35','0.5'], 1,
   'Concrete has a Poisson''s ratio of about 0.15 to 0.20, commonly taken as 0.2. Steel is about 0.3; 0.5 would mean a perfectly incompressible material.',
   'It is well below steel''s value.', 1250.0),

  ('As per IS 875, the unit weight of reinforced cement concrete is taken as:',
   array['22 kN/m³','24 kN/m³','25 kN/m³','27 kN/m³'], 2,
   'RCC is taken as 25 kN/m³ and plain cement concrete as 24 kN/m³, the difference being the steel.',
   'It is one unit heavier than plain concrete.', 1150.0),

  ('The term "development length" of reinforcement refers to:',
   array['The length needed to transfer bar stress to the concrete by bond','The total length of the bar','The lap length between two bars','The clear cover to the bar'], 0,
   'Development length is the embedment required for the bar to develop its design stress through bond with the surrounding concrete, given by Ld = φσs/(4τbd).',
   'It is about bond between steel and concrete.', 1300.0),

  ('In a rise and fall levelling reduction, an arithmetic check is that the difference between the sum of back sights and the sum of fore sights equals:',
   array['The difference between the sum of rises and the sum of falls','The sum of all rises','The last reduced level','Zero'], 0,
   'The standard check is ΣBS − ΣFS = ΣRise − ΣFall = last RL − first RL. All three must agree or the reduction contains an arithmetic error.',
   'Three quantities must agree; two of them involve sums of readings.', 1450.0),

  ('Camber is provided on a road surface primarily to:',
   array['Drain surface water to the sides','Increase the design speed','Counteract centrifugal force on curves','Improve sight distance'], 0,
   'Camber is the cross slope that sheds rainwater to the edges. Superelevation, a different provision, counteracts centrifugal force on horizontal curves.',
   'Do not confuse it with superelevation.', 1050.0),

  ('Bulking of sand refers to:',
   array['An increase in volume due to moisture','A decrease in volume on compaction','An increase in weight due to moisture','Segregation of coarse and fine particles'], 0,
   'Moisture films push sand grains apart, increasing bulk volume by as much as 20–30%. This is why volume batching of damp sand needs a bulking correction.',
   'It matters when batching by volume rather than by weight.', 1300.0),

  ('In a fully saturated soil, the degree of saturation is:',
   array['0%','50%','100%','Greater than 100%'], 2,
   'Degree of saturation is the fraction of void volume filled with water. Fully saturated means every void is filled, so 100%.',
   'The word "fully" is doing the work.', 850.0),

  ('The purpose of an expansion joint in a concrete structure is to:',
   array['Accommodate movement from temperature change','Increase load capacity','Reduce reinforcement','Improve the surface finish'], 0,
   'Expansion joints allow thermal and moisture movement to occur without inducing stresses that would crack the structure.',
   'Concrete moves when it heats and cools.', 950.0),

  ('Terzaghi''s bearing capacity factor Nc for a strip footing in a purely cohesive soil (φ = 0) under general shear is taken as:',
   array['5.14','5.7','9.0','1.0'], 1,
   'Terzaghi''s analysis gives Nc = 5.7 for φ = 0. The value 5.14 (equal to π+2) comes from Prandtl/Meyerhof theory, which is why both numbers appear in the literature.',
   'Two plausible values exist; this one is Terzaghi''s, not Prandtl''s.', 1600.0)
) as v(stem, options, correct_index, explanation, hint, rating)
where c.slug = 'civil-engineer-level-7'
  and not exists (
    select 1 from public.quiz_questions existing
    where existing.stem = v.stem and existing.exam_category_id = c.id
  );
