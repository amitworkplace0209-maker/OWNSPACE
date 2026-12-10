-- Keep the existing named accents and allow the predefined custom hex palette.
-- The app validates six-digit hex values before sending them to this column.
begin;

alter table public.user_preferences
  drop constraint if exists user_preferences_accent_color_check;

alter table public.user_preferences
  add constraint user_preferences_accent_color_check
  check (
    accent_color in (
      'indigo', 'violet', 'blue', 'cyan', 'emerald', 'teal',
      'rose', 'orange', 'amber', 'lime', 'fuchsia', 'sky'
    )
    or accent_color ~ '^#[0-9A-Fa-f]{6}$'
  );

commit;
