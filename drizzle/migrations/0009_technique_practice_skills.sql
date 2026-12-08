INSERT INTO public.skills (id, name, category, description) VALUES
('cadences-key-harmony', 'Cadences and key harmony', 'theory', 'I-IV-V-I and similar progressions that establish the key.'),
('cross-rhythms', 'Cross-rhythms', 'rhythm', 'Triplets played against duplets, often between the hands.'),
('position-shifts', 'Position shifts', 'technique', 'Passages that leave a five-finger position, including thumb crossings.')
ON CONFLICT (id) DO NOTHING;