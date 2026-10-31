Feature: Splitting a transaction
  One purchase can be split across several categories. Each line takes its share from its own category,
  and the lines must add up to the transaction before it can be saved.

  Background:
    Given I have a budget
    And I add the account "Chequing" with a balance of "1000.00"
    And I add the category group "Bills"
    And I add the category "Groceries" to "Bills"
    And I add the category "Household" to "Bills"
    And I assign "300.00" to "Groceries"
    And I assign "100.00" to "Household"

  Scenario: A split's lines must add up, then each category gets its line
    When I start a "Costco" purchase of "150.00" on "Chequing" split as "100.00" for "Groceries" and "40.00" for "Household"
    And I try to save it
    Then I see "The split lines must add up to the transaction's amount"
    When I change the split line for "Household" to "50.00"
    And I try to save it
    Then the register has an uncleared "Costco" of "$150.00" in "Split" with the memo ""
    And the "Costco" row on "Chequing" shows "$100.00" for "Groceries" and "$50.00" for "Household"
    And "Groceries" in "Bills" has "$300.00" assigned, "-$100.00" activity and "$200.00" available
    And "Household" in "Bills" has "$100.00" assigned, "-$50.00" activity and "$50.00" available
    And the server stores the phone's "v1.TransactionRecorded"

  Scenario: A saved split can be changed, and keeps its lines after a reload
    When I start a "Costco" purchase of "150.00" on "Chequing" split as "100.00" for "Groceries" and "50.00" for "Household"
    And I try to save it
    And I change the "Costco" split to "90.00" for "Groceries" and "60.00" for "Household"
    And I reload the page
    Then the "Costco" row on "Chequing" shows "$90.00" for "Groceries" and "$60.00" for "Household"
    And "Groceries" in "Bills" has "$300.00" assigned, "-$90.00" activity and "$210.00" available
    And "Household" in "Bills" has "$100.00" assigned, "-$60.00" activity and "$40.00" available

  Scenario: A split row says how many categories it holds, and its lines can be hidden and shown
    When I start a "Costco" purchase of "150.00" on "Chequing" split as "100.00" for "Groceries" and "50.00" for "Household"
    And I try to save it
    Then the register has an uncleared "Costco" of "$150.00" in "Split (2 categories)" with the memo ""
    When I hide the lines of the "Costco" split
    Then the "Costco" split's lines are hidden
    When I show the lines of the "Costco" split
    Then the "Costco" row on "Chequing" shows "$100.00" for "Groceries" and "$50.00" for "Household"
    And the "Costco" split's lines read "Bills: Groceries" and "Bills: Household"
