using ProjectEve.Gameplay.Combat;
using ProjectEve.Gameplay.Interaction;
using UnityEngine;

namespace ProjectEve.Gameplay.Demo
{
    public sealed class DemoInteractable : MonoBehaviour, IInteractable
    {
        public enum InteractionKind { Sword, Inscription, Exit }
        [SerializeField] private InteractionKind kind;
        public string Prompt => kind == InteractionKind.Sword ? "拾取余烬行者" : kind == InteractionKind.Exit ? "离开寒霜裂窟" : "调查刻痕";
        public void Configure(InteractionKind value) => kind = value;
        public void Interact(GameObject interactor)
        {
            var session = CaveDemoSession.Instance;
            if (session == null || !CaveDemoSession.CanPlay) return;
            if (kind == InteractionKind.Sword)
            {
                interactor.GetComponent<PlayerCombat>().EquipSword();
                session.ShowMessage("余烬行者。剑脊覆着霜，握柄却仍温热。左键普攻，右键重击；Space 闪避。");
                gameObject.SetActive(false);
                session.SaveGame();
            }
            else if (kind == InteractionKind.Exit) session.TryComplete();
            else session.ShowMessage("刻痕被反复划去。更深的岩缝里，风声仍在回响。");
        }
    }
}
