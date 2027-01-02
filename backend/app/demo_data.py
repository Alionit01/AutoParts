from dataclasses import dataclass


@dataclass(frozen=True)
class Platform:
    code: str
    make: str
    model: str
    first_year: int
    variants: tuple[str, str]
    price_factor: int


PLATFORMS = (
    Platform("TY-COR", "Toyota", "Corolla", 2017, ("1.3 XLi MT", "1.3 GLi AT"), 100),
    Platform("TY-YAR", "Toyota", "Yaris", 2020, ("1.3 GLi MT", "1.5 ATIV X CVT"), 93),
    Platform("TY-FOR", "Toyota", "Fortuner", 2022, ("2.8 Sigma 4", "2.8 Legender"), 178),
    Platform("HD-CTY", "Honda", "City", 2022, ("1.2 LS CVT", "1.5 Aspire CVT"), 99),
    Platform("HD-CIV", "Honda", "Civic", 2019, ("1.8 Oriel CVT", "1.5 RS Turbo CVT"), 126),
    Platform("HD-HRV", "Honda", "HR-V", 2022, ("1.5 VTi", "1.5 VTi-S"), 138),
    Platform("SZ-ALT", "Suzuki", "Alto", 2020, ("0.66 VX MT", "0.66 VXL AGS"), 65),
    Platform("SZ-CUL", "Suzuki", "Cultus", 2018, ("1.0 VXR MT", "1.0 VXL MT"), 74),
    Platform("SZ-SWF", "Suzuki", "Swift", 2022, ("1.2 GL CVT", "1.2 GLX CVT"), 86),
    Platform("HY-TUC", "Hyundai", "Tucson", 2021, ("2.0 GLS Sport FWD", "2.0 Ultimate AWD"), 151),
    Platform("HY-ELA", "Hyundai", "Elantra", 2022, ("1.6 GL AT", "2.0 GLS AT"), 122),
    Platform("KA-SPT", "Kia", "Sportage", 2020, ("2.0 FWD", "2.0 AWD"), 149),
)


@dataclass(frozen=True)
class Part:
    code: str
    category: str
    name: str
    brand: str
    description: str
    base_pkr: int
    variant_index: int | None = None


PARTS = (
    Part(
        "PAD",
        "Brakes",
        "Front brake pad set",
        "Axleline",
        "Front-axle semi-metallic pad set.",
        4700,
    ),
    Part(
        "DISC",
        "Brakes",
        "Front brake disc",
        "Axleline",
        "Single front rotor with a machined braking surface.",
        7850,
    ),
    Part(
        "OIL",
        "Filters",
        "Engine oil filter",
        "Mehr Filter Works",
        "Oil filter for a routine oil change.",
        1150,
        0,
    ),
    Part(
        "AIR",
        "Filters",
        "Engine air filter",
        "Mehr Filter Works",
        "Pleated dry filter element for the engine intake.",
        1950,
        1,
    ),
    Part(
        "CAB",
        "Filters",
        "Cabin pollen filter",
        "Mehr Filter Works",
        "Pleated particulate filter for the cabin blower.",
        1400,
    ),
    Part(
        "LINK",
        "Suspension",
        "Front stabiliser link",
        "Indus Chassis",
        "Single front anti-roll bar end link with mounting nuts.",
        3100,
    ),
    Part(
        "END",
        "Steering",
        "Outer tie rod end",
        "Indus Chassis",
        "Outer steering joint with dust boot and retaining nut.",
        3400,
    ),
    Part(
        "HORN",
        "Electrical",
        "Dual-tone horn kit",
        "Relay Road",
        "Pair of electric horns supplied with mounting brackets.",
        3450,
    ),
    Part(
        "WIP",
        "Wipers",
        "Front wiper blade pair",
        "Monsoon Clear",
        "Driver- and passenger-side blades with mounting adapters.",
        2300,
    ),
    Part(
        "RAD",
        "Cooling",
        "Radiator pressure cap",
        "Thermal Route",
        "Spring-loaded pressure cap with a rubber seal.",
        1250,
    ),
)
