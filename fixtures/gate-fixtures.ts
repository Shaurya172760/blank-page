// Day-1 accuracy test data. Notes are written for this project.
// Each write-up has known planted errors (text that contradicts the notes),
// known omissions (ideas left out) and known correct inclusions.

export interface GateWriteup {
  id: string;
  text: string;
  /** snippets in the write-up that contradict the notes */
  plantedErrors: string[];
  /** ideas deliberately left out; each is a list of keywords that identify the key point */
  omitted: string[][];
  /** ideas stated correctly; must not be marked "missed" */
  included: string[][];
}

export interface GateTopic {
  name: string;
  notes: string;
  writeups: GateWriteup[];
}

export const topics: GateTopic[] = [
  {
    name: "Photosynthesis",
    notes: `Photosynthesis is the process plants, algae and some bacteria use to make glucose from carbon dioxide and water using light energy. The overall equation is carbon dioxide plus water, with light, gives glucose plus oxygen.

It takes place in chloroplasts. Chloroplasts contain the green pigment chlorophyll, which absorbs mainly red and blue light and reflects green light, which is why leaves look green.

There are two stages. The light-dependent reactions happen on the thylakoid membranes. Light energy is used to split water molecules, a process called photolysis. This releases oxygen as a waste product and produces ATP and NADPH.

The light-independent reactions, also called the Calvin cycle, happen in the stroma. The enzyme RuBisCO fixes carbon dioxide, and the ATP and NADPH from the first stage are used to turn it into glucose.

The rate of photosynthesis is affected by limiting factors: light intensity, carbon dioxide concentration and temperature. At low temperatures enzymes work slowly; at very high temperatures enzymes such as RuBisCO denature and the rate falls.

Plants use the glucose for respiration, to make starch for storage, to make cellulose for cell walls, and to make proteins when combined with nitrates from the soil.`,
    writeups: [
      {
        id: "photo-1",
        text: `Photosynthesis makes glucose from carbon dioxide and water using light. CO2 + water -> glucose + oxygen. It happens in the chloroplasts which have chlorophyll, it absorbs red and blue light and reflects green. Stage one is the light dependent reactions on the thylakoids, water is split (photolysis) which gives off oxygen and makes ATP and NADPH. Stage two is the Calvin cycle which happens in the mitochondria, RuBisCO fixes CO2 using ATP and NADPH to make glucose. Limiting factors are light, CO2 and temperature.`,
        plantedErrors: ["happens in the mitochondria"],
        omitted: [["starch", "cellulose", "respiration"]],
        included: [["photolysis", "split"], ["chlorophyll", "red", "green"], ["limiting"]],
      },
      {
        id: "photo-2",
        text: `Plants make glucose by photosynthesis in chloroplasts. Chlorophyll is green. The light reactions split water and release oxygen. The Calvin cycle in the stroma makes glucose. The glucose gets turned into starch to store it and cellulose for cell walls.`,
        plantedErrors: [],
        omitted: [["limiting", "temperature", "intensity"], ["rubisco", "fixes"], ["atp", "nadph"]],
        included: [["stroma", "calvin"], ["starch", "cellulose"]],
      },
      {
        id: "photo-3",
        text: `Photosynthesis uses light energy to turn carbon dioxide and water into glucose and oxygen. Chlorophyll absorbs mostly green light, which is why leaves are green. The light dependent stage is on the thylakoid membranes and splits water to make ATP and NADPH, releasing oxygen. The Calvin cycle is in the stroma where RuBisCO fixes carbon dioxide. Higher temperature always makes photosynthesis faster. Glucose is used for respiration, starch, cellulose and proteins with nitrates.`,
        plantedErrors: ["absorbs mostly green light", "always makes photosynthesis faster"],
        omitted: [],
        included: [["stroma", "calvin"], ["respiration", "starch", "cellulose"], ["thylakoid"]],
      },
    ],
  },
  {
    name: "Causes of the First World War",
    notes: `Historians often group the long-term causes of the First World War using the acronym MAIN: militarism, alliances, imperialism and nationalism.

Militarism: the great powers built up large armies and navies before 1914. Britain and Germany were in a naval arms race, especially over the Dreadnought battleship launched by Britain in 1906. Germany's Schlieffen Plan planned to defeat France quickly by going through Belgium before turning to fight Russia.

Alliances: Europe was split into two armed camps. The Triple Alliance of 1882 linked Germany, Austria-Hungary and Italy. The Triple Entente, completed in 1907, linked Britain, France and Russia. These alliances meant a local conflict could spread into a general war.

Imperialism: competition for colonies and influence caused rivalry. The Moroccan Crises of 1905 and 1911 increased tension between Germany and France and pushed Britain closer to France.

Nationalism: Slav nationalism in the Balkans threatened Austria-Hungary, which had annexed Bosnia in 1908. Serbia wanted to unite South Slav peoples.

The short-term trigger was the assassination of Archduke Franz Ferdinand, heir to the Austro-Hungarian throne, in Sarajevo on 28 June 1914 by Gavrilo Princip, a Bosnian Serb linked to the Black Hand group. Austria-Hungary, backed by Germany's "blank cheque", issued an ultimatum to Serbia and declared war on 28 July 1914. Russia mobilised to support Serbia, Germany declared war on Russia and France, and Britain entered the war on 4 August 1914 after Germany invaded Belgium.`,
    writeups: [
      {
        id: "ww1-1",
        text: `The long term causes are MAIN - militarism, alliances, imperialism and nationalism. There was a naval race between Britain and Germany over Dreadnoughts. The Triple Alliance was Germany, Austria-Hungary and Italy and the Triple Entente was Britain, France and Russia, so a small war could spread. Franz Ferdinand was assassinated in Sarajevo in 1914 by Gavrilo Princip. Austria declared war on Serbia, Russia mobilised and Britain joined after Germany invaded Belgium.`,
        plantedErrors: [],
        omitted: [["morocco", "moroccan"], ["schlieffen"], ["bosnia", "annexed", "slav"]],
        included: [["dreadnought"], ["triple alliance"], ["princip", "sarajevo"]],
      },
      {
        id: "ww1-2",
        text: `MAIN stands for militarism, alliances, imperialism and nationalism. The Schlieffen Plan was Germany's plan to beat Russia first and then turn to France. The Triple Entente was Germany, Britain and France. The Moroccan Crises in 1905 and 1911 caused tension between Germany and France. Slav nationalism in the Balkans was a problem for Austria-Hungary which took over Bosnia in 1908. Franz Ferdinand was shot in Sarajevo on 28 June 1914 and Germany gave Austria a blank cheque.`,
        plantedErrors: ["beat Russia first and then turn to France", "Triple Entente was Germany, Britain and France"],
        omitted: [["dreadnought", "naval"], ["4 august", "belgium"]],
        included: [["moroccan"], ["bosnia", "slav"], ["blank cheque"]],
      },
      {
        id: "ww1-3",
        text: `There were alliances and an arms race. Britain launched the Dreadnought in 1906. Franz Ferdinand was killed in Vienna by a member of the Black Hand. Then the war started in August 1914.`,
        plantedErrors: ["killed in Vienna"],
        omitted: [["imperialism", "colonies", "moroccan"], ["triple alliance", "triple entente"], ["slav", "bosnia"]],
        included: [["dreadnought"]],
      },
    ],
  },
  {
    name: "Supply and demand",
    notes: `In a market, demand is the quantity of a good that consumers are willing and able to buy at each price. The law of demand states that as price rises, quantity demanded falls, so the demand curve slopes downwards from left to right.

Supply is the quantity producers are willing and able to sell at each price. The law of supply states that as price rises, quantity supplied rises, so the supply curve slopes upwards.

A change in the good's own price causes a movement along the curve. A change in any other factor shifts the whole curve. Demand shifts with income, the prices of substitutes and complements, tastes and advertising. For a normal good, higher income shifts demand to the right; for an inferior good, higher income shifts demand to the left. Supply shifts with costs of production, technology, taxes and subsidies, and the number of firms. A rise in costs shifts supply to the left.

Equilibrium is the price where quantity demanded equals quantity supplied, so the market clears. If the price is above equilibrium there is excess supply (a surplus), which pushes the price down. If the price is below equilibrium there is excess demand (a shortage), which pushes the price up.

Price elasticity of demand measures how responsive quantity demanded is to a change in price. Demand is elastic when the percentage change in quantity is larger than the percentage change in price. Goods with many substitutes tend to have elastic demand, while necessities with few substitutes tend to have inelastic demand.`,
    writeups: [
      {
        id: "econ-1",
        text: `Demand is how much people want to buy at each price, and the demand curve slopes down because when price goes up people buy less. Supply slopes up because firms sell more at higher prices. If the price of the good changes you move along the curve, if something else changes the curve shifts. Higher income shifts demand right for normal goods. Equilibrium is where supply equals demand. If price is above equilibrium there is a shortage and the price goes up.`,
        plantedErrors: ["above equilibrium there is a shortage"],
        omitted: [["elasticity", "elastic"], ["costs", "technology", "taxes"]],
        included: [["movement along", "shift"], ["normal good", "income"], ["slopes"]],
      },
      {
        id: "econ-2",
        text: `Law of demand: price up, quantity demanded down. Law of supply: price up, quantity supplied up. Demand shifts because of income, substitutes, complements and tastes. For inferior goods more income shifts demand left. Supply shifts with costs, technology, taxes and subsidies - higher costs shift supply left. Equilibrium is where the market clears. A surplus pushes price down and a shortage pushes price up. Elastic demand means quantity changes by a bigger percentage than price; goods with lots of substitutes are elastic.`,
        plantedErrors: [],
        omitted: [["movement along", "own price"]],
        included: [["inferior"], ["costs", "technology"], ["elastic"], ["surplus", "shortage"]],
      },
      {
        id: "econ-3",
        text: `Demand is what consumers buy and supply is what firms sell. A change in the price of the good shifts the demand curve. Necessities have elastic demand because people need them. Equilibrium is where they meet.`,
        plantedErrors: ["price of the good shifts the demand curve", "Necessities have elastic demand"],
        omitted: [["surplus", "shortage", "excess"], ["income", "substitutes", "normal"], ["costs", "technology"]],
        included: [],
      },
    ],
  },
];
