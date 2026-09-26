-- Seed 最终约束检查。固定放在 099，保证所有第二轮补充数据执行完成后再校验。
do $$
declare
    v_character_count integer;
    v_forum_large_count integer;
    v_blog_large_count integer;
    v_space_large_count integer;
    v_private_count integer;
    v_room_count integer;
    v_cross_follow integer;
    v_cross_friend integer;
    v_cross_forum integer;
    v_cross_blog integer;
    v_cross_space integer;
    v_cross_private integer;
    v_cross_room integer;
    v_cross_recommend integer;
begin
    select count(*) into v_character_count from seed_character_user;
    select count(*) into v_forum_large_count from seed_forum_large_topic;
    select count(*) into v_blog_large_count from seed_blog_large_post;
    select count(*) into v_space_large_count from seed_space_large_post;
    select count(*) into v_private_count from seed_private_session;
    select count(*) into v_room_count from seed_chat_room;

    if v_character_count <> 200 then raise exception 'Seed character count expected 200, actual %.', v_character_count; end if;
    if v_forum_large_count <> 1185 then raise exception 'Large forum topics expected 1185, actual %.', v_forum_large_count; end if;
    if v_blog_large_count <> 300 then raise exception 'Large blog posts expected 300, actual %.', v_blog_large_count; end if;
    if v_space_large_count <> 2936 then raise exception 'Large space posts expected 2936, actual %.', v_space_large_count; end if;
    if v_private_count <> 400 then raise exception 'Private sessions expected 400, actual %.', v_private_count; end if;
    if v_room_count <> 42 then raise exception 'Chat rooms expected 42, actual %.', v_room_count; end if;

    select count(*) into v_cross_follow
      from social_follow f
      join seed_character_user a on a.user_id = f.follower_user_id
      join seed_character_user b on b.user_id = f.following_user_id
     where a.community_code <> b.community_code;

    select count(*) into v_cross_friend
      from social_friend f
      join seed_character_user a on a.user_id = f.user_id
      join seed_character_user b on b.user_id = f.friend_id
     where a.community_code <> b.community_code;

    select count(*) into v_cross_forum
      from forum_reply r
      join seed_forum_large_topic t on t.topic_id = r.topic_id
      join seed_character_user u on u.user_id = r.user_id
     where t.community_code <> 'ai'
       and u.community_code <> t.community_code;

    select count(*) into v_cross_blog
      from blog_comment c
      join seed_blog_large_post p on p.post_id = c.post_id
      join seed_character_user u on u.user_id = c.user_id
     where p.community_code <> 'ai'
       and u.community_code <> p.community_code;

    select count(*) into v_cross_space
      from space_comment c
      join seed_space_large_post p on p.post_id = c.post_id
      join seed_character_user u on u.user_id = c.user_id
     where p.community_code <> 'ai'
       and u.community_code <> p.community_code;

    select count(*) into v_cross_private
      from seed_private_session s
      join chat_session_member m on m.session_id = s.session_id
      join seed_character_user u on u.user_id = m.user_id
     where u.community_code <> s.community_code;

    select count(*) into v_cross_room
      from seed_chat_room r
      join chat_session_member m on m.session_id = r.room_id
      join seed_character_user u on u.user_id = m.user_id
     where u.community_code <> r.community_code;

    select count(*) into v_cross_recommend
      from recommend_event e
      join seed_character_user u on u.user_id = e.user_id
      join seed_recommend_content c on c.content_type = e.content_type and c.content_id = e.content_id
     where u.community_code <> c.community_code;

    if v_cross_follow <> 0 then raise exception 'Cross-community follow violation count: %.', v_cross_follow; end if;
    if v_cross_friend <> 0 then raise exception 'Cross-community friend violation count: %.', v_cross_friend; end if;
    if v_cross_forum <> 0 then raise exception 'Cross-community forum reply violation count: %.', v_cross_forum; end if;
    if v_cross_blog <> 0 then raise exception 'Cross-community blog comment violation count: %.', v_cross_blog; end if;
    if v_cross_space <> 0 then raise exception 'Cross-community space comment violation count: %.', v_cross_space; end if;
    if v_cross_private <> 0 then raise exception 'Cross-community private chat violation count: %.', v_cross_private; end if;
    if v_cross_room <> 0 then raise exception 'Cross-community room membership violation count: %.', v_cross_room; end if;
    if v_cross_recommend <> 0 then raise exception 'Cross-community recommend event violation count: %.', v_cross_recommend; end if;

    raise notice 'Seed summary: characters=%, forum_large=%, blog_large=%, space_large=%, private_sessions=%, rooms=%',
        v_character_count, v_forum_large_count, v_blog_large_count, v_space_large_count, v_private_count, v_room_count;
end $$;
