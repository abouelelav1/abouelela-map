-- =====================================================================================
-- MOBA PRO — Migration 043: protected Pro content, rewarded ads, smaller hardening
--   (owner request 2026-12-25)
--   * premium_content   Pro lessons and role plans live here, not in the app, so a modified app has
--                       nothing to unlock. RLS gives them to players with an active Pro only.
--   * price_ads         Any cosmetic may also be unlocked by watching N rewarded ads. Coins stay
--                       earn-only and ads never give Coins.
--   * record_ad_view    The only way an ad counts: called by the `admob-ssv` Edge Function after it has
--                       checked Google's signature. The app cannot report a view.
--   * avatars           Pictures stay public by link, but the list of files is no longer readable.
--   * analytics         One overall limit per minute, next to the limit per install.
-- =====================================================================================

-- 1. Pro content ------------------------------------------------------------------------
create or replace function public.has_pro()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.pro_entitlements where user_id = (select auth.uid()) and active_until > now())
    or public.is_admin();
$$;
revoke all on function public.has_pro() from public, anon;
grant execute on function public.has_pro() to authenticated;

create table public.premium_content (
  kind text not null check (kind in ('lesson', 'role_plan')),
  slug text not null check (slug ~ '^[a-z][a-z0-9-]{1,40}$'),
  body jsonb not null check (jsonb_typeof(body) = 'object'),
  updated_at timestamptz not null default now(),
  primary key (kind, slug)
);
alter table public.premium_content enable row level security;
create policy "premium_content: Pro players read" on public.premium_content for select to authenticated using ((select public.has_pro()));
revoke all on public.premium_content from anon;
revoke insert, update, delete, truncate on public.premium_content from authenticated;

insert into public.premium_content (kind, slug, body) values
  ('lesson', 'rotation', $j${"blocks":[{"t":"p","x":"الروتيشن يعني تسيب مكانك وتروح مكان تاني تعمل فيه 3 ضد 2. المهارة هنا في التوقيت مش في سرعة الإيد."},{"t":"diagram","id":"rotation","caption":"الميد بيزق الموجة، وبعدين ينزل من النهر ومعاه الجانجلر."},{"t":"h","x":"الترتيب الصح"},{"t":"list","ordered":true,"items":["خلّص موجتك زق سريع عشان خصمك ينشغل بيها.","امشي من مكان مش مكشوف. لو شافوك بتتحرك المفاجأة راحت.","ابعت إشارة لفريقك قبل ما توصل بـ 5 ثواني.","بعد القتلة خدوا برج أو وحش، وبعدين كل واحد يرجع لموجته."]},{"t":"h","x":"إمتى متتحركش"},{"t":"p","x":"لو موجة كبيرة داخلة على برجك، أو اللاين اللي رايحله خصمه راجع ومستخبي تحت برجه. الروتيشن الفاشل بيخسّرك موجتين ودي خسارة ذهب مؤكدة قصاد قتلة محتملة."},{"t":"h","x":"خصمك هو اللي اتحرك؟"},{"t":"p","x":"عندك اختيارين. تمشي وراه، أو تاخد حاجة قصاده في الناحية التانية. لو هو سبقك بأكتر من 3 ثواني، غالبًا الاختيار التاني أحسن: ازق موجتك واضرب البرج."},{"t":"rule","x":"متروحش ورا قتال خسران. خد هدف في الناحية التانية من الخريطة."}],"quiz":[{"q":"أول خطوة قبل الروتيشن؟","options":["أدخل بوش","أشتري سلاح","أخلّص موجتي"],"answer":2,"why":"لو سبت الموجة، برجك هو اللي بيدفع التمن."},{"q":"خصمك في الميد نزل تحت من 5 ثواني. الأحسن؟","options":["أجري وراه","أضرب برج الميد","أرجع القاعدة"],"answer":1,"why":"هتوصل متأخر، فخد هدف قصاده."},{"q":"إمتى الروتيشن غلط؟","options":["لما الجانجلر معاك","لما خصم اللاين قدام","لما موجة كبيرة داخلة على برجك"],"answer":2,"why":"خسارة الموجة والبرج مؤكدة، والقتلة مش مؤكدة."}]}$j$::jsonb),
  ('lesson', 'teamfight', $j${"blocks":[{"t":"p","x":"أغلب القتالات الجماعية بتتحسم في أول ثانيتين. مين اتمسك الأول، ومين كان واقف غلط."},{"t":"diagram","id":"teamfight","caption":"التانك والفايتر قدام، الساحر والرامي ورا، والقاتل من الجنب."},{"t":"h","x":"ترتيب الدخول"},{"t":"list","ordered":true,"items":["التانك يمسك هدف أو يفتح القتال.","الساحر يرمي مهاراته على اللي اتمسك.","الفايتر يقفل الطريق على خط الخصم الخلفي.","القاتل يستنى لحد ما مهارات التثبيت بتاعة الخصم تخلص، وبعدين يدخل على الرامي.","الرامي يضرب أقرب هدف آمن طول الوقت."]},{"t":"h","x":"تضرب مين؟"},{"t":"p","x":"الرامي بيضرب أقرب واحد يقدر يوصله من غير ما يموت. مش لازم تجري ورا رامي الخصم وتعدّي على التانك بتاعهم. القاتل هو اللي شغلته يوصل للخط الخلفي."},{"t":"h","x":"إمتى تهرب"},{"t":"p","x":"لو أول واحد مات منكم هو الساحر أو الرامي، والخصم لسه كامل، انسحبوا فورًا. موتة واحدة أحسن من خمسة."},{"t":"rule","x":"لو انت الرامي: عايش وبتضرب التانك أحسن من ميت وانت بتحاول توصل للرامي."}],"quiz":[{"q":"القاتل يدخل إمتى؟","options":["أول واحد","بعد ما مهارات التثبيت تخلص","بعد ما القتال يخلص"],"answer":1,"why":"لو دخل بدري هيتمسك ويموت قبل ما يعمل حاجة."},{"q":"انت الرامي وقدامك تانك الخصم. تعمل إيه؟","options":["أضربه من مسافة آمنة","أستنى","أعدّيه وأروح للرامي"],"answer":0,"why":"ضررك المستمر هو قيمتك، ولازم تفضل عايش."},{"q":"الساحر بتاعكم مات في أول ثانية والخصم كامل. القرار؟","options":["نروح للوحش الكبير","نكمّل","ننسحب"],"answer":2,"why":"4 ضد 5 من غير ضرركم الأساسي قتال خسران."}]}$j$::jsonb),
  ('lesson', 'draft', $j${"blocks":[{"t":"p","x":"تشكيلة الفريق بتقول هتلعبوا إزاي. قبل ما تختار بطلك المفضل، بص الفريق ناقصه إيه."},{"t":"h","x":"راجع الأربع حاجات دي"},{"t":"list","ordered":true,"items":["حد يفتح القتال: تانك أو فايتر معاه مهارة تثبيت.","نوعين ضرر: سحري وجسدي. لو كله نوع واحد الخصم هيشتري دفاع واحد ويرتاح.","حد يكسر أبراج: الرامي غالبًا.","حد ينضف الموجات بسرعة عشان تعرفوا تدافعوا."]},{"t":"h","x":"مين بيكسب على مين"},{"t":"table","head":["لو الخصم معاه","اختار","ليه"],"rows":[["قاتل","تانك بمهارات تثبيت","بيمسكه وهو داخل"],["رامي من غير حماية","قاتل","بيوصله ويخلّصه بسرعة"],["كذا تانك","رامي أو فايتر بضرر مستمر","الضرر السريع مبيكفيش"],["ساحر بمدى بعيد","قاتل أو فايتر سريع","بيقفل المسافة"]]},{"t":"h","x":"البطل اللي بتعرفه أهم"},{"t":"p","x":"الكاونتر بيساعد، بس لو أول مرة تلعب البطل ده غالبًا هتخسر بيه. اختار كاونتر من الأبطال اللي لعبتهم 20 جيم على الأقل."},{"t":"rule","x":"جهّز 3 أبطال: واحد أساسي، وواحد لو اتعمله بان، وواحد كاونتر."}],"quiz":[{"q":"الفريق كله ضرره جسدي. المشكلة؟","options":["الخصم هيشتري دفاع واحد ويوقفكم","المانا هتخلص","مفيش مشكلة"],"answer":0,"why":"التنويع بيجبر الخصم يقسم فلوسه على نوعين دفاع."},{"q":"الخصم اختار قاتل. أنسب رد؟","options":["رامي تاني","ساحر من غير هروب","تانك بتثبيت"],"answer":2,"why":"التثبيت بيوقف القاتل وهو داخل ويحمي خطك الخلفي."},{"q":"كاونتر ممتاز بس عمرك ما لعبته. تختاره؟","options":["أيوه","لأ، أختار بطل بعرفه","أيوه لو الجيم رانك"],"answer":1,"why":"خبرتك بالبطل بتفرق أكتر من ميزة الكاونتر."}]}$j$::jsonb),
  ('lesson', 'closing', $j${"blocks":[{"t":"p","x":"أشهر طريقة للخسارة: تبقى متقدم، تدخلوا قتال تحت برج الخصم من غير سبب، تموتوا الخمسة، والخصم يكسب."},{"t":"h","x":"اضغط من لاينين"},{"t":"p","x":"زق اللاين الجانبي الأول، وبعدين اتجمعوا في الميد. الخصم لازم يبعت حد يدافع في الجنب، فيبقى قدامكم 4 بس."},{"t":"diagram","id":"siege","caption":"موجة كبيرة في الجنب بتشد مدافع، والفريق بيضرب من الميد."},{"t":"h","x":"الترتيب الآمن"},{"t":"list","ordered":true,"items":["نضّفوا الرؤية حوالين الوحش المتأخر.","زقوا اللاين الأبعد عن الوحش.","خدوا الوحش أو اقتلوا اللي ييجي يمنعكم.","ادخلوا مع موجة الجنود ومع الوحش، واضربوا البرج مش الأبطال.","لو البرج وقع ودمكم قليل، ارجعوا اشتروا وتعالوا تاني."]},{"t":"h","x":"وانت متأخر"},{"t":"p","x":"متقاتلش في مكان مفتوح. دافع عن الأبراج ونضّف الموجات واستنى غلطة. في آخر الجيم وقت الرجوع للحياة بيطول، فقتال واحد كسبان ممكن يقلب الجيم كله."},{"t":"rule","x":"متقدم؟ قلّل المخاطرة. كل قتال مش محتاجه فرصة للخصم يرجع."}],"quiz":[{"q":"فريقك متقدم. أأمن طريقة تقفل بيها؟","options":["ندوّر على قتلات في الجانجل","قتال تحت البرج فورًا","زق لاين جانبي ثم وحش ثم برج"],"answer":2,"why":"كل خطوة بتقلل عدد المدافعين قبل ما تدخل."},{"q":"كسرتوا برج ودمكم قليل والخصم راجع. تعملوا إيه؟","options":["نكمّل للقاعدة","نرجع نشتري","نستنى تحت البرج"],"answer":1,"why":"البرج مش هيرجع، والقتال بدم قليل ممكن يضيّع كل حاجة."},{"q":"إنت متأخر في الذهب. أحسن خطة؟","options":["دفاع عند الأبراج واستنى غلطة","استسلام","قتال في النهر"],"answer":0,"why":"البرج بيعوّض فرق القوة، والغلطة في الآخر بتقلب الجيم."}]}$j$::jsonb),
  ('role_plan', 'tank', $j${"plan":[{"phase":"أول الجيم","steps":["ساعد الميد يخلّص أول موجة","امشي مع الجانجلر على أول لاين ضعيف","اكشف النهر قبل أول وحش كبير"]},{"phase":"نص الجيم","steps":["خليك قريب من الرامي أو الساحر","ابدأ القتال بس لو عددكم أكتر","كشّف الجانجل بتاع الخصم مع الفريق"]},{"phase":"آخر الجيم","steps":["متموتش قبل الوحش المتأخر","وفّر مهارة التثبيت للرامي أو القاتل","اقف بين خصمك وخطك الخلفي"]}]}$j$::jsonb),
  ('role_plan', 'fighter', $j${"plan":[{"phase":"أول الجيم","steps":["ركّز على الضربة الأخيرة والمستوى","ثبّت اللاين قريب من برجك لو خصمك أقوى","انزل النهر بس لو موجتك خلصت"]},{"phase":"نص الجيم","steps":["اكسر أول برج في اللاين","اضغط اللاين البعيد عن الوحش الكبير","ارجع للفريق قبل القتال مش بعده"]},{"phase":"آخر الجيم","steps":["زق لاين جانبي وشد مدافع","ادخل على الخط الخلفي من الجنب","متموتش لوحدك في الجنب والوحش عايش"]}]}$j$::jsonb),
  ('role_plan', 'mage', $j${"plan":[{"phase":"أول الجيم","steps":["خلّص الموجة أسرع من خصمك","اتحرك مع التانك على لاين جانبي","احتفظ بمهارة هروب لو الجانجلر مختفي"]},{"phase":"نص الجيم","steps":["احمي برج الميد لأنه بيفتح الخريطة","كن موجود عند كل وحش كبير","كشّف الأحراش بمهارة رخيصة"]},{"phase":"آخر الجيم","steps":["مهارتك الكبيرة للي التانك مسكه","نضّف الموجات لو بتدافعوا","متبانش في الأول، خلي الخصم يدوّر عليك"]}]}$j$::jsonb),
  ('role_plan', 'assassin', $j${"plan":[{"phase":"أول الجيم","steps":["ابدأ بالباف اللي بطلك محتاجه","خلّص نص الجانجل وبص على اللاينات","كن عند أول وحش كبير في ميعاده"]},{"phase":"نص الجيم","steps":["اسرق وحوش الخصم لو شايفه بعيد","ادخل على اللي ماشي لوحده","بعد كل قتلة خد هدف"]},{"phase":"آخر الجيم","steps":["وفّر مهارة الخطف للوحش المتأخر","استنى مهارات التثبيت تخلص","هدفك الرامي، مش أقرب واحد"]}]}$j$::jsonb),
  ('role_plan', 'marksman', $j${"plan":[{"phase":"أول الجيم","steps":["جمّع ذهب وخليك قريب من برجك","متدخلش قتال من غير التانك","ارجع اشتري لما ذهبك يكفي سلاح كامل"]},{"phase":"نص الجيم","steps":["اكسر أول برج بعد أي قتلة","خد موجات اللاين الأقرب للفريق","امشي ورا التانك مش قدامه"]},{"phase":"آخر الجيم","steps":["متظهرش لوحدك خالص","كل ثانية انت عايش فيها ضرر للفريق","البرج قبل الأبطال لو الطريق فاضي"]}]}$j$::jsonb);

-- 2. Rewarded ads -------------------------------------------------------------------------
alter table public.cosmetic_items add column price_ads smallint check (price_ads is null or price_ads between 1 and 50);
comment on column public.cosmetic_items.price_ads is 'Rewarded ads to watch to unlock the item; null = not offered. Works next to the Coins or Google Play price.';
alter type public.cosmetic_source add value if not exists 'ad_reward';

create table public.ad_views (
  transaction_id text primary key check (char_length(transaction_id) between 6 and 128),
  user_id uuid not null references auth.users (id) on delete cascade,
  cosmetic_id uuid not null references public.cosmetic_items (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index ad_views_user_idx on public.ad_views (user_id, created_at);
create index ad_views_cosmetic_idx on public.ad_views (cosmetic_id);
alter table public.ad_views enable row level security;
create policy "ad_views: own read" on public.ad_views for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.ad_views from anon;
revoke insert, update, delete, truncate on public.ad_views from authenticated;

-- Counts one verified ad and hands the item over when enough were watched.
create or replace function public.record_ad_view(p_user_id uuid, p_cosmetic_id uuid, p_transaction_id text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.cosmetic_items;
  v_views integer;
begin
  -- One at a time per player, so two callbacks cannot both miss the last view.
  perform pg_advisory_xact_lock(hashtextextended('ad:' || p_user_id::text, 0));
  if exists (select 1 from public.ad_views where transaction_id = p_transaction_id) then
    return 'duplicate';
  end if;
  if not exists (select 1 from public.profiles where id = p_user_id) or public.is_user_suspended(p_user_id) then
    return 'player_not_allowed';
  end if;
  select * into v_item from public.cosmetic_items where id = p_cosmetic_id and is_active and deleted_at is null;
  if v_item.id is null or v_item.price_ads is null then
    return 'not_offered';
  end if;
  if exists (select 1 from public.user_cosmetics where user_id = p_user_id and cosmetic_id = p_cosmetic_id) then
    return 'owned';
  end if;
  if (select count(*) from public.ad_views where user_id = p_user_id and created_at > now() - interval '24 hours') >= 20 then
    return 'daily_limit';
  end if;

  insert into public.ad_views (transaction_id, user_id, cosmetic_id) values (p_transaction_id, p_user_id, p_cosmetic_id);
  select count(*) into v_views from public.ad_views where user_id = p_user_id and cosmetic_id = p_cosmetic_id;
  if v_views < v_item.price_ads then
    return 'counted';
  end if;
  insert into public.user_cosmetics (user_id, cosmetic_id, cosmetic_type, source)
    values (p_user_id, v_item.id, v_item.type, 'ad_reward')
    on conflict do nothing;
  return 'unlocked';
end;
$$;
revoke all on function public.record_ad_view(uuid, uuid, text) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.record_ad_view(uuid, uuid, text) to service_role;
  end if;
end $$;

-- 3. Avatars: links still open for everyone; listing the bucket is for the owner and admins ---------
alter policy "avatars: public read" on storage.objects to authenticated
  using (bucket_id = 'avatars' and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_admin()));
alter policy "avatars: public read" on storage.objects rename to "avatars: owner list";

-- 4. Analytics flood limit --------------------------------------------------------------------
create index if not exists analytics_events_received_idx on public.analytics_events (received_at);
create or replace function public.log_analytics_events(
  p_install_id uuid,
  p_platform text,
  p_app_version text,
  p_events jsonb
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_event jsonb;
  v_at timestamptz;
  v_count integer := 0;
begin
  if p_install_id is null then
    raise exception 'install id required' using errcode = 'check_violation';
  end if;
  if p_events is null or jsonb_typeof(p_events) <> 'array' then
    raise exception 'events must be an array' using errcode = 'check_violation';
  end if;
  if jsonb_array_length(p_events) > 50 then
    raise exception 'too many events in one batch (max 50)' using errcode = 'check_violation';
  end if;
  if (select count(*) from public.analytics_events
       where install_id = p_install_id and received_at > now() - interval '1 minute') >= 600 then
    raise exception 'rate limited' using errcode = 'check_violation';
  end if;
  -- A script can invent install ids, so there is also a limit for everybody together.
  if (select count(*) from (select 1 from public.analytics_events
       where received_at > now() - interval '1 minute' limit 20000) recent) >= 20000 then
    raise exception 'rate limited' using errcode = 'check_violation';
  end if;

  for v_event in select * from jsonb_array_elements(p_events) loop
    -- Bad items are skipped, not fatal: one broken event must not lose the batch.
    if jsonb_typeof(v_event) <> 'object' or coalesce(v_event ->> 'name', '') !~ '^[a-z][a-z0-9_]{1,47}$' then
      continue;
    end if;
    begin
      v_at := (v_event ->> 'at')::timestamptz;
    exception when others then
      v_at := null;
    end;
    -- Clocks lie: accept up to 7 days back (offline queue) and 5 minutes ahead.
    if v_at is null or v_at < now() - interval '7 days' or v_at > now() + interval '5 minutes' then
      v_at := now();
    end if;
    begin
      insert into public.analytics_events (install_id, user_id, name, screen, props, platform, app_version, occurred_at)
      values (
        p_install_id,
        v_user,
        v_event ->> 'name',
        left(nullif(v_event ->> 'screen', ''), 80),
        case when jsonb_typeof(v_event -> 'props') = 'object' and pg_column_size(v_event -> 'props') <= 2048
             then v_event -> 'props' else '{}'::jsonb end,
        case when p_platform in ('android', 'ios', 'web') then p_platform else 'android' end,
        left(nullif(p_app_version, ''), 20),
        v_at
      );
      v_count := v_count + 1;
    exception when check_violation then
      continue;
    end;
  end loop;
  return v_count;
end;
$$;
revoke all on function public.log_analytics_events(uuid, text, text, jsonb) from public;
grant execute on function public.log_analytics_events(uuid, text, text, jsonb) to anon, authenticated;
