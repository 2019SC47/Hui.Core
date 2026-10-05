using ProjectEve.Gameplay.Interaction;
using UnityEngine;

namespace ProjectEve.Gameplay.Demo
{
    public sealed class ChapterInteraction : MonoBehaviour, IInteractable
    {
        public enum InteractionKind { Camp, Trail, Chest }
        [SerializeField] private ChapterOneArea area;
        [SerializeField] private InteractionKind kind;
        public string Prompt => kind == InteractionKind.Camp ? "营火 · 休息与交付"
            : kind == InteractionKind.Trail ? "调查路标" : "打开物资宝箱";
        public void Configure(ChapterOneArea chapter, InteractionKind value) { area = chapter; kind = value; }
        public void Interact(GameObject player)
        {
            if (!CaveDemoSession.CanPlay) return;
            if (kind == InteractionKind.Camp) CaveDemoSession.Instance.GetComponent<StoryFlow>().Camp(player, area);
            else if (kind == InteractionKind.Trail) area.ExploreTrail();
            else area.OpenChest();
        }
    }
}
