-- Add Lydia Joyes' post-session feedback as a "Nice Word" (client win)
-- Source: email thread with Lydia Joyes re: Matilda Joyes (Nov 2026)

insert into public.client_wins (user_id, client_id, client_name, content, context)
values (
  '6f2caa85-bfce-4264-97cd-c0d2f62b24f0',
  'cbce5902-375b-4d3d-8b79-0bc4857ee77b',
  'Lydia Joyes',
  'She had a huge sleep after seeing you and slept in the next day, which was lovely. Generally her mood has been lighter and has not been trying to avoid school, so I’m very grateful for this. She recommended you to a teacher at school, so she must be enjoying seeing you :) finally something that’s not CBS!',
  'Email feedback (post-session)'
)
on conflict do nothing;
