// Interior models. Radii are fractions of the body radius, outermost first. These are model-based estimates.
const L = (r, name, color, text) => ({ r, name, color, text });
export const LAYERS = {
  sun: [L(1,'Convective zone','#d96a1a','Hot plasma boils upward, cools and sinks. Its cell tops are the granules you see.'),
    L(.71,'Radiative zone','#f0a22c','Energy creeps outward as photons, scattered endlessly; the journey takes on the order of 100,000 years.'),
    L(.25,'Core','#fff0b8','About 15 million °C. Fusion turns roughly 620 million tonnes of hydrogen into helium each second.')],
  mercury: [L(1,'Crust and mantle','#8a7a6a','A thin rocky shell, only about 400 km deep.'), L(.83,'Outer core (liquid)','#d9822b','Molten iron; its motion drives a weak global magnetic field.'), L(.41,'Inner core','#f2c14e','Likely solid. The core spans about 85% of the planet’s radius.')],
  venus: [L(1,'Crust','#9a7050','Basaltic, a few tens of km thick.'), L(.99,'Mantle','#a84b24','Silicate rock; whether it convects like Earth’s is an open question.'), L(.52,'Core','#e8a23a','Iron-rich. Its size and state are still poorly constrained.')],
  earth: [L(1,'Crust','#6d5846','5–70 km of rock: thin under oceans, thick under mountains.'), L(.99,'Mantle','#a6401f','Solid rock that flows over millions of years and moves the plates.'), L(.546,'Outer core (liquid)','#e8892a','Flowing iron generates Earth’s magnetic field.'), L(.192,'Inner core (solid)','#fbd46a','Solid iron-nickel at about 5,200 °C.')],
  moon: [L(1,'Crust','#9d9a94','About 40 km thick on average, thicker on the far side.'), L(.975,'Mantle','#6e5f55','Source of the dark basalt plains.'), L(.2,'Core','#d9993d','Small: a solid inner and fluid outer iron core.')],
  mars: [L(1,'Crust','#9c5a3c','On average several tens of km thick, thicker in the southern highlands.'), L(.985,'Mantle','#8a3a24','InSight seismology shows a silicate mantle, probably with a molten layer at its base.'), L(.49,'Liquid core','#d98a35','Iron with sulfur and other light elements.')],
  jupiter: [L(1,'Molecular hydrogen','#c9a27e','Gas that gradually thickens into liquid; there is no solid surface.'), L(.85,'Metallic hydrogen','#7b7f96','Under millions of atmospheres hydrogen conducts like a metal and powers the magnetic field.'), L(.45,'Diffuse core','#8c6a50','Juno gravity data point to heavy elements spread out, not a compact ball.')],
  saturn: [L(1,'Molecular hydrogen','#d8c08e','Hydrogen and helium gas and liquid.'), L(.6,'Metallic hydrogen','#86849a','Helium “rain” separating here helps explain Saturn’s extra heat.'), L(.3,'Fuzzy core','#8e7458','Cassini ring seismology suggests a broad, mixed core.')],
  uranus: [L(1,'Hydrogen-helium envelope','#a9d4d6','With methane, which gives the colour.'), L(.8,'Fluid “ices”','#3f7f99','Hot, dense water, ammonia and methane.'), L(.2,'Rocky core','#8a6c55','Size very uncertain.')],
  neptune: [L(1,'Hydrogen-helium envelope','#6e9fe0','With methane.'), L(.8,'Fluid “ices”','#2f5f9e','Water, ammonia and methane under immense pressure.'), L(.25,'Rocky core','#8a6c55','About the mass of Earth.')],
  pluto: [L(1,'Water-ice crust','#cfc4b4','Rigid bedrock of ice, veneered with nitrogen, methane and CO ices.'), L(.86,'Possible ocean','#3c6f96','A subsurface liquid-water ocean is inferred, not confirmed.'), L(.72,'Rocky core','#7d5f4c','Most of Pluto’s mass.')],
};
