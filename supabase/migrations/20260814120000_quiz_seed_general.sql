-- A second bank: the general paper that Kharidar, Nayab Subba and most non-technical posts
-- share — Nepal general knowledge, English usage, arithmetic and basic computing.
--
-- Same rule as the civil bank: only facts that do not move. Constitutional structure, geography
-- and grammar are stable; seat allocations after a fresh amendment, current office holders,
-- rates and quotas are not, and a preparation tool that is confidently out of date is worse
-- than one that stays quiet. Those belong to an admin with the gazette open.

insert into public.exam_categories (name, slug)
select 'General Knowledge & Aptitude', 'general-knowledge-aptitude'
where not exists (select 1 from public.exam_categories where slug = 'general-knowledge-aptitude');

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
  ('The present Constitution of Nepal was promulgated in which year?',
   array['2015 AD (2072 BS)','2007 AD (2063 BS)','2019 AD (2076 BS)','1990 AD (2047 BS)'], 0,
   'The Constitution of Nepal was promulgated on 20 September 2015 (3 Ashoj 2072 BS) by the second Constituent Assembly, replacing the Interim Constitution of 2007.',
   'It followed the second Constituent Assembly.', 950.0),

  ('How many provinces does Nepal have under the present constitution?',
   array['5','6','7','8'], 2,
   'Nepal is a federal democratic republic with seven provinces, alongside 77 districts and 753 local levels.',
   'The same number as the days in a week.', 900.0),

  ('How many local levels (rural municipalities, municipalities, sub-metropolitan and metropolitan cities) are there in Nepal?',
   array['744','753','761','775'], 1,
   'There are 753 local levels. The figure was 744 at the first restructuring and was revised to 753.',
   'It is just above seven hundred and fifty.', 1250.0),

  ('How many districts are there in Nepal?',
   array['75','76','77','78'], 2,
   'Federal restructuring raised the count from 75 to 77, adding Nawalpur and Parasi (from Nawalparasi) and Rukum East and West.',
   'Two more than the old figure most people remember.', 1050.0),

  ('The total number of seats in the House of Representatives of Nepal is:',
   array['240','265','275','601'], 2,
   'The House of Representatives has 275 members — 165 elected first-past-the-post and 110 through proportional representation.',
   'It splits into 165 plus 110.', 1150.0),

  ('Which is the longest river flowing through Nepal?',
   array['Koshi','Gandaki','Karnali','Bagmati'], 2,
   'The Karnali is Nepal''s longest river and also its oldest, rising in Tibet and running through the far west.',
   'It gives its name to a province in the west.', 1100.0),

  ('Rara, the largest lake in Nepal, lies in which district?',
   array['Mugu','Dolpa','Humla','Jumla'], 0,
   'Rara Lake lies in Mugu district within Rara National Park, at about 2,990 m.',
   'Its national park shares the lake''s name.', 1350.0),

  ('The national flower of Nepal is:',
   array['Rhododendron (Lali Gurans)','Marigold','Lotus','Orchid'], 0,
   'The rhododendron, known locally as lali gurans, is the national flower. The national bird is the danphe (Himalayan monal).',
   'It blooms across the hills in spring and is red.', 850.0),

  ('Nepal became a member of the United Nations in:',
   array['1949','1955','1962','1971'], 1,
   'Nepal joined the United Nations on 14 December 1955.',
   'The mid-1950s.', 1250.0),

  ('Choose the correct sentence:',
   array['He has been working here since five years.','He has been working here for five years.','He is working here since five years.','He works here since five years.'], 1,
   '"For" is used with a duration (five years); "since" is used with a point in time (2019, Monday). The present perfect continuous is right for an action still going on.',
   'Duration takes one preposition, a starting point takes the other.', 1150.0),

  ('Choose the word most nearly opposite in meaning to "SCARCE":',
   array['Abundant','Rare','Limited','Meagre'], 0,
   'Scarce means in short supply, so its opposite is abundant. Rare, limited and meagre are all near-synonyms of scarce.',
   'Three of the four options mean much the same thing as each other.', 1000.0),

  ('Identify the correctly spelt word:',
   array['Acheivement','Achievment','Achievement','Acheivment'], 2,
   'Achievement: "i" before "e" here, and the "e" of achieve is kept before -ment.',
   'Keep the whole of the verb "achieve" before the ending.', 950.0),

  ('The passive form of "The committee approved the proposal" is:',
   array['The proposal was approved by the committee.','The proposal is approved by the committee.','The proposal has approved by the committee.','The proposal approved by the committee.'], 0,
   'A simple past active becomes "was/were + past participle" in the passive, so approved becomes was approved.',
   'Keep the tense of the original — it is simple past.', 1050.0),

  ('If the price of an item rises from Rs. 400 to Rs. 500, what is the percentage increase?',
   array['20%','25%','30%','40%'], 1,
   'Increase is 100 on an original of 400, so 100/400 = 25%. A common error is dividing by the new price instead of the original.',
   'Divide the change by the original price, not the new one.', 1050.0),

  ('The simple interest on Rs. 10,000 at 8% per annum for 3 years is:',
   array['Rs. 2,400','Rs. 2,600','Rs. 800','Rs. 3,200'], 0,
   'SI = P × R × T / 100 = 10,000 × 8 × 3 / 100 = Rs. 2,400.',
   'Principal times rate times time, over a hundred.', 950.0),

  ('If a : b = 2 : 3 and b : c = 4 : 5, then a : c equals:',
   array['8 : 15','2 : 5','6 : 20','3 : 10'], 0,
   'Make b common: a : b = 8 : 12 and b : c = 12 : 15, so a : c = 8 : 15.',
   'Scale both ratios so the shared term matches.', 1400.0),

  ('A shopkeeper sells an article for Rs. 1,200 at a profit of 20%. The cost price was:',
   array['Rs. 960','Rs. 1,000','Rs. 1,020','Rs. 1,100'], 1,
   'Selling price = cost × 1.20, so cost = 1200 / 1.2 = Rs. 1,000. Subtracting 20% of the selling price gives 960, which is the usual wrong answer.',
   'The profit percentage is on cost, not on the selling price.', 1350.0),

  ('Which type of computer memory loses its contents when power is switched off?',
   array['RAM','ROM','Hard disk','Flash drive'], 0,
   'RAM is volatile working memory and is cleared when power is lost. ROM, hard disks and flash drives all retain data without power.',
   'It is the one the computer uses only while it is running.', 900.0),

  ('In a spreadsheet, which formula adds the values in cells A1 through A10?',
   array['=ADD(A1:A10)','=SUM(A1:A10)','=TOTAL(A1:A10)','=A1+A10'], 1,
   '=SUM(A1:A10) totals the whole range. =A1+A10 adds only the two end cells and ignores everything between them.',
   'The colon means "through", and the function name is three letters.', 950.0),

  ('Which of the following is an operating system?',
   array['MS Word','Linux','Google Chrome','Photoshop'], 1,
   'Linux is an operating system. The others are applications that run on top of one.',
   'The others are all programs you open after the machine has started.', 850.0)
) as v(stem, options, correct_index, explanation, hint, rating)
where c.slug = 'general-knowledge-aptitude'
  and not exists (
    select 1 from public.quiz_questions existing
    where existing.stem = v.stem and existing.exam_category_id = c.id
  );
