using UnityEngine;

namespace ProjectEve.Gameplay.Interaction
{
    public interface IInteractable
    {
        string Prompt { get; }

        void Interact(GameObject interactor);
    }
}
