# Patang Pals

One of you runs across the rooftops holding the string. The other one **is** the kite. A game for two or three friends, in the browser, on a PC.

## Play
Open the page, choose **Play with friends** and send the link. Alone, a bot plays the other half. Two people can also share one keyboard.

| | Arrows | Space | S |
|---|---|---|---|
| Runner | run | jump | hold: pull the string in |
| Kite | steer | hold: catch the wind and lift | dive |

The runner's speed keeps the kite in the air and fills its wind. The kite spends its wind to carry the runner. Roles change at every checkpoint.

## Run it yourself
```
npm install
npm run dev:server     # rooms, port 8787
npm run dev            # the page, port 5173
npm test
npm run build && npm start
```

## Put it online (Render, free)
New > Blueprint > pick this repository > Apply. One service serves everything. The free plan sleeps after 15 minutes without players: the first visit then takes about a minute.
