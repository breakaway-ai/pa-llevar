-- The bot's full turn as AI SDK ModelMessages: its tool calls, their results and the
-- final text. The next turn sends them back so the model remembers what set_order
-- returned. body keeps the text the customer saw; older rows have null here.

alter table public.messages add column model_messages jsonb;
