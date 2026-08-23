# Notifications

Les notifications BetterIntra sont une inbox simple : type, body, url cliquable, date, et un `read_at` (null tant que ce n’est pas lu). Pas de mute ni de préférences fines. Elles expirent automatiquement au bout de **sept jours**.

Auth : JWT + Intra lié.

## À quoi ça sert dans le produit

Trois moments du CDC poussent une notif aujourd’hui. Quand quelqu’un t’écrit en DM, tu reçois un `type: "dm"` avec une `url` vers la conversation. Quand quelqu’un te follow (et que tu as un compte BI), tu reçois un `follow`. Quand quelqu’un crée un event BetterIntra, **tous les autres** users BI reçoivent un `event`.

Chaque item porte un `body` affichable tel quel, et une `url` front (chemin relatif) pour le deep-link au clic.

## Lister l’inbox

```js
const { items, unread_count } = await fetch(
  "http://localhost:8000/notifications?limit=50",
  { headers: { Authorization: `Bearer ${access_token}` } },
).then((r) => r.json());
```

## Marquer comme lu

Le clic front appelle `POST /notifications/{id}/read` (idempotent, 404 si ce n’est pas à toi). « Tout lu » appelle `POST /notifications/read-all` et renvoie `{ updated }`.

```js
await fetch(`http://localhost:8000/notifications/${id}/read`, {
  method: "POST",
  headers: { Authorization: `Bearer ${access_token}` },
});

await fetch("http://localhost:8000/notifications/read-all", {
  method: "POST",
  headers: { Authorization: `Bearer ${access_token}` },
});
```

## Le live

Le même objet est poussé en WebSocket sous `notification.created`. Le socket est documenté dans [Chat & temps réel](./chat-realtime) — pas besoin d’un second canal.

```js
// event WS reçu
// { type: "notification.created", payload: { …même shape que l’item REST… } }
```

Suite : [Chat](./chat-realtime) (origine des DM), [Events](./events) (origine des notifs event), [Cookbook](./frontend-cookbook).
