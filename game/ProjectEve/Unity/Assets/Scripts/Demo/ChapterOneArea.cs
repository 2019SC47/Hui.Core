using ProjectEve.Gameplay.Combat;
using UnityEngine;

namespace ProjectEve.Gameplay.Demo
{
    public sealed class ChapterOneArea : MonoBehaviour
    {
        [SerializeField] private GameObject[] enemies;
        [SerializeField] private GameObject chest;
        [SerializeField] private Transform player, trail, camp;
        public int DefeatedMask { get; private set; }
        public bool TrailExplored { get; private set; }
        public bool ChestOpened { get; private set; }
        public bool Completed { get; private set; }
        public int Supplies { get; private set; }
        public int AwardedChest { get; private set; }
        public int AwardedCompletion { get; private set; }
        public int DefeatedCount
        {
            get { var count = 0; for (var index = 0; index < enemies.Length; index++) if ((DefeatedMask & (1 << index)) != 0) count++; return count; }
        }
        public string Objective => Completed ? "区域 A 已完成 · 物资 " + Supplies
            : !TrailExplored ? "调查岔路上的路标"
            : !ChestOpened ? "在岔路尽头寻找宝箱"
            : DefeatedCount < enemies.Length ? "清理道路敌人  " + DefeatedCount + " / " + enemies.Length
            : "返回营火，完成探索";
        public string NavigationHint
        {
            get
            {
                if (Completed) return "第一章开发样板 · 后续区域制作中";
                var destination = !TrailExplored ? trail : !ChestOpened ? chest.transform : DefeatedCount == enemies.Length ? camp : null;
                if (destination == null)
                    foreach (var enemy in enemies) if (enemy.activeInHierarchy) { destination = enemy.transform; break; }
                if (destination == null) return "";
                var direction = destination.position - player.position;
                var compass = Mathf.Abs(direction.z) > Mathf.Abs(direction.x) ? (direction.z > 0 ? "北" : "南") : (direction.x > 0 ? "东" : "西");
                return compass + "侧 · " + Mathf.RoundToInt(new Vector2(direction.x, direction.z).magnitude) + " 米   /   物资 " + Supplies;
            }
        }
        public void ConfigureNavigation(Transform actor, Transform marker, Transform fire) { player = actor; trail = marker; camp = fire; }
        public void Configure(GameObject[] actors, GameObject cache) { enemies = actors; chest = cache; }
        public void NotifyDefeated(GameObject actor)
        {
            var index = System.Array.IndexOf(enemies, actor);
            if (index < 0 || (DefeatedMask & (1 << index)) != 0) return;
            DefeatedMask |= 1 << index;
            CaveDemoSession.Instance.ShowMessage("道路敌人已清理 " + DefeatedCount + " / " + enemies.Length);
            CaveDemoSession.Instance.SaveGame();
        }
        public void ExploreTrail()
        {
            if (!CaveDemoSession.CanPlay) return;
            TrailExplored = true;
            CaveDemoSession.Instance.ShowMessage("岔路通向一处旧物资点。沿石阶向东探索。");
            CaveDemoSession.Instance.SaveGame();
        }
        public bool OpenChest()
        {
            if (!CaveDemoSession.CanPlay || ChestOpened) return false;
            foreach (var actor in enemies)
                if (actor.activeInHierarchy && Vector3.Distance(actor.transform.position, chest.transform.position) < 7f)
                { CaveDemoSession.Instance.ShowMessage("附近仍有敌人，先确保宝箱周围安全。"); return false; }
            ChestOpened = true; AwardedChest = Mods.ChapterRewardDefinition.Read().chest; Supplies += AwardedChest; chest.SetActive(false);
            CaveDemoSession.Instance.ShowMessage("获得物资 ×" + AwardedChest + "。清理道路后返回营地。");
            CaveDemoSession.Instance.SaveGame();
            return true;
        }
        public bool RestAtCamp(GameObject player)
        {
            if (!CaveDemoSession.CanPlay) return false;
            player.GetComponent<Health>().Restore(100f);
            if (TrailExplored && ChestOpened && DefeatedCount == enemies.Length)
            {
                if (!Completed) { Completed = true; AwardedCompletion = Mods.ChapterRewardDefinition.Read().completion; Supplies += AwardedCompletion; }
                CaveDemoSession.Instance.SaveGame();
                CaveDemoSession.Instance.CompleteChapterArea();
                return true;
            }
            CaveDemoSession.Instance.ShowMessage("生命已恢复，探索进度已保存。" + Objective);
            CaveDemoSession.Instance.SaveGame();
            return false;
        }
        public void Restore(CaveDemoSession.SaveData data)
        {
            DefeatedMask = data.defeatedMask; TrailExplored = data.trailExplored;
            ChestOpened = data.chestOpened; Completed = data.chapterCompleted; Supplies = data.supplies;
            AwardedChest = data.awardedChest; AwardedCompletion = data.awardedCompletion;
            for (var index = 0; index < enemies.Length; index++) enemies[index].SetActive((DefeatedMask & (1 << index)) == 0);
            chest.SetActive(!ChestOpened);
        }
    }
}
