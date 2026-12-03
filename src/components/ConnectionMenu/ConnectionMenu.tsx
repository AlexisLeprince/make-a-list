import { FirebaseError } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { auth } from "../../lib/firebase";
import classes from "./ConnectionMenu.module.css";

type FormMode = "sign-in" | "sign-up";

type ConnectionMenuProps = {
  user: User | null;
}

function getAuthErrorMessage(error: unknown): string {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case "auth/email-already-in-use":
        return "Cette adresse e-mail possède déjà un compte.";
      case "auth/invalid-credential":
        return "L'adresse e-mail ou le mot de passe est incorrect.";
      case "auth/invalid-email":
        return "Veuillez saisir une adresse e-mail valide.";
      case "auth/weak-password":
        return "Le mot de passe doit contenir au moins 6 caractères.";
      case "auth/too-many-requests":
        return "Trop de tentatives. Veuillez réessayer plus tard.";
      case "auth/network-request-failed":
        return "Connexion impossible. Vérifiez votre connexion internet.";
      case "auth/popup-closed-by-user":
        return "La fenêtre de connexion Google a été fermée.";
      case "auth/popup-blocked":
        return "La fenêtre Google a été bloquée par votre navigateur.";
      case "auth/account-exists-with-different-credential":
        return "Un compte existe déjà avec cette adresse. Connectez-vous avec votre méthode habituelle.";
    }
  }

  console.error("Erreur d'authentification :", error);
  return "Une erreur inattendue est survenue. Veuillez réessayer.";
}

export default function ConnectionMenu({ user }: ConnectionMenuProps) {
  
  const [isOpen, setIsOpen] = useState(false);
  const [formMode, setFormMode] = useState<FormMode | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const closeOnOutsideClick = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !menuRef.current?.contains(event.target)
      ) {
        setIsOpen(false);
        setFormMode(null);
        setErrorMessage("");
      }
    };

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        setFormMode(null);
        setErrorMessage("");
      }
    };

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);

    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  const openForm = (mode: FormMode) => {
    setFormMode(mode);
    setErrorMessage("");
    setEmail("");
    setPassword("");
  };

  const closeMenu = () => {
    setIsOpen(false);
    setFormMode(null);
    setErrorMessage("");
  };

  const submitCredentials = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!formMode) return;

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      if (formMode === "sign-in") {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        await createUserWithEmailAndPassword(auth, email, password);
      }
      closeMenu();
    } catch (error: unknown) {
      setErrorMessage(getAuthErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const signInWithGoogle = async () => {
    setIsSubmitting(true);
    setErrorMessage("");

    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
      closeMenu();
    } catch (error: unknown) {
      setErrorMessage(getAuthErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    setErrorMessage("");
    try {
      await signOut(auth);
      closeMenu();
    } catch (error: unknown) {
      setErrorMessage(getAuthErrorMessage(error));
    }
  };

  const toggleMenu = () => {
    setIsOpen((open) => !open);
    setFormMode(null);
    setErrorMessage("");
  };

  return (
    <div className={classes.container} ref={menuRef}>
      <button
        type="button"
        className={`${classes.menuButton} ${user ? classes.connected : ""}`}
        aria-label={
          user ? "Ouvrir le menu de mon compte" : "Ouvrir le menu de connexion"
        }
        aria-expanded={isOpen}
        aria-controls="connection-menu"
        onClick={toggleMenu}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="8" r="4" />
          <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
        </svg>
      </button>

      {isOpen && (
        <section
          id="connection-menu"
          className={classes.menu}
          aria-label={user ? "Informations du compte" : "Menu de connexion"}
        >
          {user ? (
            <div className={classes.account}>
              <h2>Mon compte</h2>
              <p className={classes.userEmail}>{user.email}</p>
              <button
                type="button"
                className={classes.actionButton}
                onClick={handleSignOut}
              >
                Se déconnecter
              </button>
            </div>
          ) : formMode ? (
            <form className={classes.form} onSubmit={submitCredentials}>
              <h2>
                {formMode === "sign-in" ? "Se connecter" : "Créer un compte"}
              </h2>
              <label>
                Adresse e-mail
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </label>
              <label>
                Mot de passe
                <input
                  type="password"
                  autoComplete={
                    formMode === "sign-in" ? "current-password" : "new-password"
                  }
                  minLength={6}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
              </label>
              {errorMessage && (
                <p className={classes.error} role="alert">
                  {errorMessage}
                </p>
              )}
              <button
                type="submit"
                className={classes.actionButton}
                disabled={isSubmitting}
              >
                {isSubmitting
                  ? "Veuillez patienter..."
                  : formMode === "sign-in"
                    ? "Se connecter"
                    : "Créer mon compte"}
              </button>
              <button
                    type="button"
                    className={classes.googleButton}
                    onClick={signInWithGoogle}
                    disabled={isSubmitting}
              >
                    <svg viewBox="0 0 48 48" aria-hidden="true">
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.74 7.18l7.73 6C44.43 37.98 46.98 31.83 46.98 24.55Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.75-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.52 2.56 10.78l7.97-6.19Z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.15 1.45-4.89 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"
                      />
                    </svg>
                    Continuer avec Google
              </button>
              <button
                type="button"
                className={classes.textButton}
                onClick={() =>
                  openForm(formMode === "sign-in" ? "sign-up" : "sign-in")
                }
              >
                {formMode === "sign-in"
                  ? "Créer un compte"
                  : "J'ai déjà un compte"}
              </button>
            </form>
          ) : (
            <div className={classes.actions}>
              <h2>Bienvenue</h2>
              <button
                type="button"
                className={classes.actionButton}
                onClick={() => openForm("sign-in")}
              >
                Se connecter
              </button>
              <button
                type="button"
                className={classes.secondaryButton}
                onClick={() => openForm("sign-up")}
              >
                Créer un compte
              </button>
              <button
                type="button"
                className={classes.googleButton}
                onClick={signInWithGoogle}
                disabled={isSubmitting}
              >
                <svg viewBox="0 0 48 48" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.74 7.18l7.73 6C44.43 37.98 46.98 31.83 46.98 24.55Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.75-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.52 2.56 10.78l7.97-6.19Z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.15 1.45-4.89 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"
                  />
                </svg>
                Continuer avec Google
              </button>
            </div>
          )}
          {user && errorMessage && (
            <p className={classes.error} role="alert">
              {errorMessage}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
