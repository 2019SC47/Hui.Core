using UnityEngine;

namespace ProjectEve.Gameplay.Interaction
{
    public sealed class PrototypeInteractable : MonoBehaviour, IInteractable
    {
        [SerializeField] private string prompt = "调查";
        [TextArea]
        [SerializeField] private string message = "岩壁上留下了无法辨认的刻痕。";

        public string Prompt => prompt;

        public void Interact(GameObject interactor)
        {
            Debug.Log($"[{interactor.name}] {message}", this);
        }
    }
}
