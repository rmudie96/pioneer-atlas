import "./model-appendix.css";

export function ModelAppendix() {
  return (
    <article className="model-appendix">
      <section aria-labelledby="method-title">
        <h2 id="method-title">The PIONEER model</h2>
        <p>In the Independent Commission on Neighbourhoods’ paper <em>Restarting the Engine</em>, we make the case for reindustrialisation as a means of improving employment prospects for people living in some of England’s most disadvantaged neighbourhoods. We developed PIONEER to understand which industries could grow in the areas where these residents live and work, what goods they could export and how many jobs this could support.</p>
        <p>To do this, we bring together estimates of how much more of each product the UK could export by 2030 with data on the industries people work in and the jobs they do across 149 local economies in England.</p>
        <p>PIONEER is the Place-based Industrial Opportunities for Neighbourhood Employment and Economic Renewal model.</p>
        <h3>Overall analytical approach</h3>
        <p>We could estimate where an increase in UK exports might support jobs by looking at where the industries producing these goods already employ people. There is an obvious limitation to this approach. If an area had lost all its jobs in a particular industry, we would rule out any prospect of that industry returning.</p>
        <p>Research into how local economies diversify over time suggests that the industries a place develops tend to be related to those in which it already specialises.¹ A firm looking to manufacture a new product, for example, may be able to draw on many of the same suppliers and recruit people with many of the same skills as firms already operating locally.</p>
        <p>We therefore consider both the scope for <strong>industrial expansion</strong> in places where an industry already employs people and for <strong>diversification</strong> in places where it currently employs no one.</p>
        <h3>Identifying the UK’s unrealised export potential</h3>
        <p>We use the International Trade Centre’s (ITC) <em>Advanced Export Potential</em> data for the UK. The ITC takes account of the UK’s capacity to supply a product, expected demand in each market and the ease of trade between the two countries.</p>
        <p>For each product and market, the ITC compares its estimate of export potential in 2030 with a weighted average of exports over 2020–24. Where potential exceeds current exports, the difference is the unrealised export potential. Exports above their estimated potential in one market do not offset opportunities elsewhere. We use the ITC’s world total for each product and convert US dollars into sterling at a fixed rate of £0.74 to $1.</p>
        <p><strong>Matching products to industries.</strong> Trade statistics classify goods by product, whereas employment statistics classify businesses by industry. We matched ITC product groups to six-digit Harmonised System (HS) codes and then to eight-digit commodity codes (CN8). Using the PRODCOM classification of industrial products, we linked these to four-digit UK Standard Industrial Classification (SIC 2007) codes.</p>
        <p>We gave equal weight to each HS code within a product group and to each commodity code within an HS code. Where a commodity was linked to several industries, we divided its value between them using the weights derived from the links between commodity, product and industry codes. This ensures we count each product’s value once.</p>
        <p>Of the 262 production industries we considered, we retained 89 with at least £250m of UK unrealised export potential in products we could fully match to industries. This threshold focuses the analysis on opportunities large enough to be shared across a number of local economies.</p>
        <footer>
          <p>1   F. Neffke, M. Henning and R. Boschma, How Do Regions Diversify over Time? Industry Relatedness and the Development of New Growth Paths in Regions, Economic Geography, 87(3), 2011, pp. 237–265.</p>
        </footer>
      </section>
      <section aria-labelledby="method-local">
        <h2 id="method-local">Identifying local industrial opportunities</h2>
        <p>We use Travel to Work Areas (TTWAs) as our measure of a local economy. These reflect the journeys people make between home and work, which often cut across local authority boundaries. We use the 149 TTWAs wholly in England, using the Office for National Statistics’ (ONS) 2011 boundaries.</p>
        <h3>Assessing the existing industrial base and workforce</h3>
        <p><strong>Industrial specialisation.</strong> Using the 2024 Business Register and Employment Survey (BRES), we divide the proportion of jobs in an industry in each TTWA by the equivalent proportion across Great Britain. This gives us a measure of revealed comparative advantage (RCA). An RCA of two, for example, means that the industry accounts for twice as large a share of employment locally as it does nationally.</p>
        <p><strong>Industrial relatedness.</strong> Following IPPR,² we identify all the production industries in which each of the 218 TTWAs in Great Britain specialises (an RCA above one). For each pair of industries, we count the areas which specialise in both. We then use cosine similarity to measure the extent to which the two industries tend to be found alongside the same set of local specialisms.</p>
        <p>For each prospective industry, we sum its relatedness to the industries in which the area specialises. We divide this by the sum of its relatedness to all other production industries.</p>
        <p><strong>Workforce readiness.</strong> Using Census 2021, we compare the occupations of residents in work with the occupational breakdown of each industry group across England and Wales. We weight each of 104 occupational groups by its share of the industry’s workforce. An occupation receives its full weight where its share of local employment equals or exceeds its national share, and proportionately less where it falls below this.</p>
        <p>We rank areas for each industry separately. Industrial relatedness compares the 218 British TTWAs and workforce readiness compares the 149 English TTWAs.</p>
        <h3>Selecting industries for each local economy</h3>
        <p>We identify 5,889 opportunities across England using the following criteria.</p>
        <dl>
          <dt>Expansion (4,080)</dt>
          <dd>At least 50 recorded jobs locally in the industry, or at least 10 jobs and an RCA of one or more. This allows us to include smaller industries that are comparatively important locally.</dd>
          <dt>Diversification (1,809)</dt>
          <dd>No recorded local employment in the industry. The area ranks at or above the 70th percentile on either industrial relatedness or workforce readiness and at or above the 50th percentile on the other.</dd>
        </dl>
        <p>We exclude precious metals production from diversification as the value of trade can reflect fluctuations in commodity prices and the re-export of goods produced elsewhere.</p>
        <p className="burnley-example"><strong>Burnley.</strong> BRES records no employment in the manufacture of lifting and handling equipment. Burnley does, however, specialise in the manufacture of engines and turbines, electric motors and machine tools. For lifting and handling equipment, Burnley ranks in the 91st percentile for industrial relatedness and the 62nd for workforce readiness. It therefore meets both criteria for diversification.</p>
        <footer>
          <p>2   P. Narayanan et al., Manufacturing matters: The cornerstone of a competitive green economy, IPPR, May 2024.</p>
          <p>Sources include ONS, Business Register and Employment Survey, 2024, and Census 2021, tables RM024 and CT21_0434. Where the Census groups industries together, we use the same occupational profile for each industry in the group.</p>
        </footer>
      </section>
      <section aria-labelledby="method-uplift">
        <h2 id="method-uplift">Estimating additional exports and jobs</h2>
        <p>We estimate how much of the UK’s unrealised export potential could be realised in England under two different assumptions. Our <strong>lower estimate</strong> applies England’s share of employment in that industry in Great Britain to the UK export opportunity.³ Our <strong>upper estimate</strong> assumes that producers in England secure the full UK opportunity.</p>
        <h3>Distributing export potential across local economies</h3>
        <p>In 82 industries, we allocate 50% of the export potential to expansion and 50% to diversification. The equal split is a modelling assumption. A greater allocation to expansion would concentrate more of the gains in existing centres of production. In the remaining seven industries, no area qualifies for diversification. We allocate all of the potential to expansion.</p>
        <p><strong>Expansion.</strong> We divide this amount between qualifying areas in proportion to the number of people already employed in the industry in each area.</p>
        <p><strong>Diversification.</strong> For each qualifying area, we take the average of its industrial relatedness and workforce readiness percentile scores and multiply this by the square root of total employment in its production industries. We divide the result by the sum across qualifying areas. Taking the square root allows us to reflect the size of the industrial workforce while limiting the influence of the largest local economies.</p>
        <p>We use employment coefficients from the ONS’s 2023 input-output framework to estimate how many full-time equivalent (FTE) jobs each £1m of additional annual exports could support, both directly in the local industry and indirectly across the UK supply chain.</p>
        <h3>How much of this potential might be realised?</h3>
        <p>We model three scenarios in which one-third, two-thirds or all of the unrealised export potential is achieved by 2030. We hold each area’s share constant across all three.</p>
        <p><strong>Lifting and handling equipment in Burnley.</strong> We estimate that England could account for £1.47bn to £1.65bn of additional annual exports in this industry. Burnley is one of four areas qualifying for diversification. It accounts for 29.6% of the amount allocated to diversification, or 14.8% of the total for England. For every £1m of additional exports we estimate that 3.89 direct FTE jobs could be supported.</p>
        <table aria-label="Lifting and handling equipment in Burnley by scenario">
          <thead><tr><th scope="col">Potential realised</th><th scope="col">Additional annual exports</th><th scope="col">Direct FTE jobs in Burnley</th></tr></thead>
          <tbody>
            <tr><th scope="row">One-third</th><td>£72.6m to £81.6m</td><td>282 to 317</td></tr>
            <tr><th scope="row">Two-thirds</th><td>£145.1m to £163.3m</td><td>564 to 634</td></tr>
            <tr><th scope="row">All</th><td>£217.7m to £244.9m</td><td>846 to 951</td></tr>
          </tbody>
        </table>
        <h3>Interpreting the findings</h3>
        <p>The ranges reflect our assumptions about England’s share of UK export potential. The product and market figures are UK estimates. Our local estimates apply to the industry as a whole.</p>
        <p>We show the proportion of residents living in England’s 20% most deprived neighbourhoods alongside these estimates. This measure plays no part in selecting industries or allocating exports. The employment figures illustrate gross jobs supported. They cannot tell us how many would be new, where supply chain jobs would be located or who would take up the jobs locally.</p>
        <footer>
          <p>3   BRES excludes Northern Ireland from the figures used here. We therefore use England’s share of employment in Great Britain to approximate its share of UK employment. Figures in the table are rounded after calculation.</p>
        </footer>
      </section>
    </article>
  );
}
