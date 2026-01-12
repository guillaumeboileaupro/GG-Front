import { Injectable } from "@angular/core";

type Locale = "fr";

const messages: Record<Locale, Record<string, string>> = {
  fr: {
    "error.network": "Serveur injoignable. Vérifiez votre connexion ou l'API.",
    "error.unauthorized": "Session expirée ou identifiants invalides.",
    "error.generic": "Une erreur est survenue. Réessayez."
  }
};

@Injectable({ providedIn: "root" })
export class I18nService {
  private locale: Locale = "fr";

  t(key: string, fallback?: string) {
    return messages[this.locale][key] ?? fallback ?? key;
  }
}
